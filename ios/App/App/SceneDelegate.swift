import UIKit
import Capacitor
import CoreMotion
import Speech
import AVFoundation
import CoreImage
import PhotosUI

@objc(MTMotionPlugin)
public class MTMotionPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MTMotionPlugin"
    public let jsName = "MTMotion"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    private let motionManager = CMMotionManager()
    private let motionQueue: OperationQueue = {
        let q = OperationQueue()
        q.name = "com.minhthu.motion"
        q.maxConcurrentOperationCount = 1
        return q
    }()

    @objc public func start(_ call: CAPPluginCall) {
        guard motionManager.isDeviceMotionAvailable else {
            call.reject("DeviceMotion unavailable on this device")
            return
        }
        motionManager.stopDeviceMotionUpdates()
        motionManager.deviceMotionUpdateInterval = 1.0 / 60.0
        let radToDeg = 180.0 / Double.pi
        let gMs2 = 9.80665
        motionManager.startDeviceMotionUpdates(to: motionQueue) { [weak self] data, _ in
            guard let self = self, let d = data else { return }
            let gx = (d.gravity.x + d.userAcceleration.x) * gMs2
            let gy = (d.gravity.y + d.userAcceleration.y) * gMs2
            let gz = (d.gravity.z + d.userAcceleration.z) * gMs2
            let payload: [String: Any] = [
                "rotationRate": [
                    "alpha": d.rotationRate.x * radToDeg,
                    "beta": d.rotationRate.y * radToDeg,
                    "gamma": d.rotationRate.z * radToDeg
                ],
                "accelerationIncludingGravity": [
                    "x": gx,
                    "y": gy,
                    "z": gz
                ],
                "acceleration": [
                    "x": d.userAcceleration.x * gMs2,
                    "y": d.userAcceleration.y * gMs2,
                    "z": d.userAcceleration.z * gMs2
                ],
                "interval": 16.67
            ]
            self.notifyListeners("accel", data: payload)
        }
        call.resolve(["ok": true])
    }

    @objc public func stop(_ call: CAPPluginCall) {
        motionManager.stopDeviceMotionUpdates()
        call.resolve(["ok": true])
    }

    deinit {
        motionManager.stopDeviceMotionUpdates()
    }
}

@objc(MTSpeechPlugin)
public class MTSpeechPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MTSpeechPlugin"
    public let jsName = "MTSpeech"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "abort", returnType: CAPPluginReturnPromise)
    ]

    private let audioEngine = AVAudioEngine()
    private var recognitionRequest: SFSpeechAudioBufferRecognitionRequest?
    private var recognitionTask: SFSpeechRecognitionTask?
    private var speechRecognizer: SFSpeechRecognizer?
    private var silenceTimer: Timer?
    private var maxTimer: Timer?
    private var lastTranscript = ""
    private var isListening = false
    private var isAborted = false
    private var hasDeliveredFinal = false

    @objc public func isAvailable(_ call: CAPPluginCall) {
        call.resolve([
            "available": true,
            "status": SFSpeechRecognizer.authorizationStatus().rawValue
        ])
    }

    @objc public func start(_ call: CAPPluginCall) {
        let lang = call.getString("lang") ?? "vi-VN"
        SFSpeechRecognizer.requestAuthorization { [weak self] authStatus in
            guard let self = self else { return }
            guard authStatus == .authorized else {
                call.reject("Chưa cấp quyền Nhận dạng giọng nói (Cài đặt → MinhThu Touchpad → Nhận dạng giọng nói).")
                return
            }
            AVAudioSession.sharedInstance().requestRecordPermission { [weak self] granted in
                guard let self = self else { return }
                guard granted else {
                    call.reject("Chưa cấp quyền Micro (Cài đặt → MinhThu Touchpad → Micro).")
                    return
                }
                DispatchQueue.main.async {
                    self.startSessionOnMain(lang: lang, call: call)
                }
            }
        }
    }

    private func startSessionOnMain(lang: String, call: CAPPluginCall) {
        cleanupSession(cancelTask: true)
        lastTranscript = ""
        isAborted = false
        hasDeliveredFinal = false

        let recognizer = SFSpeechRecognizer(locale: Locale(identifier: lang))
            ?? SFSpeechRecognizer(locale: Locale(identifier: "en-US"))
            ?? SFSpeechRecognizer()
        guard let recognizer = recognizer else {
            call.reject("Thiết bị không hỗ trợ SFSpeechRecognizer.")
            return
        }
        guard recognizer.isAvailable else {
            call.reject("Bộ nhận dạng giọng nói iOS tạm thời chưa sẵn sàng — kiểm tra Siri/Đọc chính tả hoặc mạng.")
            return
        }
        speechRecognizer = recognizer

        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playAndRecord, mode: .spokenAudio, options: [.duckOthers, .defaultToSpeaker, .allowBluetooth])
            try session.setActive(true, options: .notifyOthersOnDeactivation)
        } catch {
            call.reject("Không mở được phiên âm thanh iOS: \(error.localizedDescription)")
            return
        }

        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = true
        recognitionRequest = req

        if audioEngine.isRunning {
            audioEngine.stop()
        }
        audioEngine.reset()
        let inputNode = audioEngine.inputNode
        inputNode.removeTap(onBus: 0)
        inputNode.installTap(onBus: 0, bufferSize: 1024, format: nil) { [weak req] buffer, _ in
            req?.append(buffer)
        }

        audioEngine.prepare()
        do {
            try audioEngine.start()
        } catch {
            cleanupSession(cancelTask: true)
            call.reject("Không khởi động được bộ thu âm: \(error.localizedDescription)")
            return
        }

        isListening = true
        notifyListeners("state", data: ["state": "started"])

        recognitionTask = recognizer.recognitionTask(with: req) { [weak self] result, error in
            DispatchQueue.main.async {
                guard let self = self else { return }
                if let result = result {
                    let text = result.bestTranscription.formattedString.trimmingCharacters(in: .whitespacesAndNewlines)
                    if !text.isEmpty {
                        self.lastTranscript = text
                        self.notifyListeners("partial", data: ["text": text])
                        self.resetSilenceTimer()
                    }
                    if result.isFinal {
                        self.deliverFinalAndCleanup()
                        return
                    }
                }
                if let error = error {
                    if !self.hasDeliveredFinal {
                        if !self.isAborted && !self.lastTranscript.isEmpty {
                            self.deliverFinalAndCleanup()
                        } else if !self.isAborted {
                            self.notifyListeners("error", data: ["message": error.localizedDescription])
                            self.cleanupSession(cancelTask: true)
                        }
                    }
                }
            }
        }

        maxTimer = Timer.scheduledTimer(withTimeInterval: 14.0, repeats: false) { [weak self] _ in
            self?.finishNormally()
        }

        call.resolve([
            "ok": true,
            "lang": recognizer.locale.identifier
        ])
    }

    @objc public func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let snap = self.lastTranscript.trimmingCharacters(in: .whitespacesAndNewlines)
            if !self.isListening && !self.hasDeliveredFinal {
                self.deliverFinalAndCleanup()
            } else {
                self.finishNormally()
            }
            call.resolve(["ok": true, "text": snap])
        }
    }

    @objc public func abort(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.isAborted = true
            self.hasDeliveredFinal = true
            self.cleanupSession(cancelTask: true)
            self.notifyListeners("state", data: ["state": "aborted"])
            call.resolve(["ok": true])
        }
    }

    private func resetSilenceTimer() {
        silenceTimer?.invalidate()
        silenceTimer = Timer.scheduledTimer(withTimeInterval: 1.8, repeats: false) { [weak self] _ in
            self?.finishNormally()
        }
    }

    private func finishNormally() {
        silenceTimer?.invalidate()
        silenceTimer = nil
        maxTimer?.invalidate()
        maxTimer = nil
        if audioEngine.isRunning {
            audioEngine.stop()
        }
        audioEngine.inputNode.removeTap(onBus: 0)
        recognitionRequest?.endAudio()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) { [weak self] in
            guard let self = self, !self.hasDeliveredFinal && !self.isAborted else { return }
            self.deliverFinalAndCleanup()
        }
    }

    private func deliverFinalAndCleanup() {
        guard !hasDeliveredFinal else { return }
        hasDeliveredFinal = true
        let finalText = lastTranscript.trimmingCharacters(in: .whitespacesAndNewlines)
        cleanupSession(cancelTask: false)
        notifyListeners("final", data: ["text": finalText])
    }

    private func cleanupSession(cancelTask: Bool) {
        silenceTimer?.invalidate()
        silenceTimer = nil
        maxTimer?.invalidate()
        maxTimer = nil
        if audioEngine.isRunning {
            audioEngine.stop()
        }
        audioEngine.inputNode.removeTap(onBus: 0)
        recognitionRequest?.endAudio()
        if cancelTask {
            recognitionTask?.cancel()
        }
        recognitionRequest = nil
        recognitionTask = nil
        isListening = false
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    deinit {
        cleanupSession(cancelTask: true)
    }
}

@objc(MTClipboardPlugin)
public class MTClipboardPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MTClipboardPlugin"
    public let jsName = "MTClipboard"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getChangeCount", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise)
    ]

    private var activeObserver: NSObjectProtocol?

    override public func load() {
        activeObserver = NotificationCenter.default.addObserver(
            forName: UIApplication.didBecomeActiveNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            guard let self = self else { return }
            self.notifyListeners("didBecomeActive", data: [
                "changeCount": UIPasteboard.general.changeCount
            ])
        }
    }

    @objc public func getChangeCount(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["changeCount": UIPasteboard.general.changeCount])
        }
    }

    private func resizedImageForClipboard(_ image: UIImage, maxDimension: CGFloat = 1600) -> UIImage {
        let width = image.size.width
        let height = image.size.height
        let longest = max(width, height)
        guard longest > maxDimension, width > 0, height > 0 else {
            return image
        }
        let scale = maxDimension / longest
        let targetSize = CGSize(width: floor(width * scale), height: floor(height * scale))
        let format = UIGraphicsImageRendererFormat.default()
        format.scale = 1.0
        let renderer = UIGraphicsImageRenderer(size: targetSize, format: format)
        return renderer.image { _ in
            image.draw(in: CGRect(origin: .zero, size: targetSize))
        }
    }

    @objc public func read(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let pb = UIPasteboard.general
            let count = pb.changeCount
            if pb.hasImages, let rawImage = pb.image {
                let scaled = self.resizedImageForClipboard(rawImage, maxDimension: 1600)
                if let jpegData = scaled.jpegData(compressionQuality: 0.84) {
                    call.resolve([
                        "kind": "image",
                        "mime": "image/jpeg",
                        "dataBase64": jpegData.base64EncodedString(),
                        "changeCount": count
                    ])
                    return
                }
            }
            if pb.hasStrings, let str = pb.string, !str.isEmpty {
                let clipped = str.count > 65536 ? String(str.prefix(65536)) : str
                call.resolve([
                    "kind": "text",
                    "text": clipped,
                    "changeCount": count
                ])
                return
            }
            call.resolve([
                "kind": "empty",
                "changeCount": count
            ])
        }
    }

    @objc public func write(_ call: CAPPluginCall) {
        let kind = call.getString("kind") ?? "text"
        if kind == "image" {
            guard let b64 = call.getString("dataBase64"),
                  let data = Data(base64Encoded: b64, options: .ignoreUnknownCharacters),
                  let image = UIImage(data: data) else {
                call.reject("Invalid clipboard image payload")
                return
            }
            DispatchQueue.main.async {
                let pb = UIPasteboard.general
                pb.image = image
                call.resolve([
                    "ok": true,
                    "kind": "image",
                    "changeCount": pb.changeCount
                ])
            }
            return
        }

        let text = call.getString("text") ?? ""
        DispatchQueue.main.async {
            let pb = UIPasteboard.general
            pb.string = text
            call.resolve([
                "ok": true,
                "kind": "text",
                "changeCount": pb.changeCount
            ])
        }
    }

    deinit {
        if let observer = activeObserver {
            NotificationCenter.default.removeObserver(observer)
            activeObserver = nil
        }
    }
}

class MTBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(MTNetworkPlugin())
        bridge?.registerPluginInstance(MTChannelPlugin())
        bridge?.registerPluginInstance(MTMotionPlugin())
        bridge?.registerPluginInstance(MTSpeechPlugin())
        bridge?.registerPluginInstance(MTClipboardPlugin())
        bridge?.registerPluginInstance(MTQRScannerPlugin())
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = MTBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

@objc(MTNetworkPlugin)
public final class MTNetworkPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MTNetworkPlugin"
    public let jsName = "MTNetwork"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "probe", returnType: CAPPluginReturnPromise)
    ]

    private let client: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.waitsForConnectivity = true
        config.timeoutIntervalForResource = 12
        config.urlCache = nil
        config.httpCookieStorage = nil
        return URLSession(configuration: config)
    }()

    @objc public func probe(_ call: CAPPluginCall) {
        guard let raw = call.getString("origin"), let base = URL(string: raw),
              ["http", "https"].contains(base.scheme ?? ""), base.host != nil,
              base.user == nil, base.password == nil, base.query == nil,
              base.path.isEmpty || base.path == "/" else {
            call.reject("Invalid PC address")
            return
        }
        var request = URLRequest(url: base.appendingPathComponent("api/ios-ping"))
        request.timeoutInterval = 9
        request.setValue("MinhThu/3.0 (iOS Mobile)", forHTTPHeaderField: "User-Agent")
        client.dataTask(with: request) { data, response, error in
            if let err = error as NSError? {
                call.resolve(["code": err.code, "message": err.localizedDescription])
                return
            }
            let json = (try? JSONSerialization.jsonObject(with: data ?? Data())) as? [String: Any]
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            let valid = json?["ok"] as? Bool == true && json?["app"] as? String == "MinhThu 3D Mouse"
            call.resolve(["status": status, "valid": valid, "host": json?["host"] as? String ?? ""])
        }.resume()
    }

    deinit { client.invalidateAndCancel() }
}

@objc(MTChannelPlugin)
public final class MTChannelPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MTChannelPlugin"
    public let jsName = "MTChannel"
    public let pluginMethods: [CAPPluginMethod] = ["connect", "write", "disconnect"].compactMap {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }
    private var task: URLSessionWebSocketTask?
    private var current = ""

    @objc public func connect(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let raw = call.getString("url"),
              let url = URL(string: raw), ["ws","wss"].contains(url.scheme ?? ""),
              url.host != nil, url.path == "/ws", url.user == nil else {
            call.reject("Invalid socket")
            return
        }
        DispatchQueue.main.async {
            self.task?.cancel()
            self.current = id
            var req = URLRequest(url: url)
            req.setValue("MinhThu/3.0 (iOS Mobile)", forHTTPHeaderField: "User-Agent")
            let socket = URLSession.shared.webSocketTask(with: req)
            socket.maximumMessageSize = 16 * 1024 * 1024
            self.task = socket
            socket.resume()
            self.read(socket, id)
            call.resolve()
        }
    }

    private func read(_ socket: URLSessionWebSocketTask, _ id: String) {
        socket.receive { [weak self] result in
            DispatchQueue.main.async {
                guard let self = self, self.task === socket else { return }
                switch result {
                case .success(.string(let text)):
                    self.notifyListeners("frame", data: ["id": id, "text": text])
                case .success(.data(let data)):
                    self.notifyListeners("frame", data: ["id": id, "binary": data.base64EncodedString()])
                case .failure(let error):
                    self.notifyListeners("frame", data: ["id": id, "error": (error as NSError).code])
                    return
                default: return
                }
                self.read(socket, id)
            }
        }
    }

    @objc public func write(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let socket = self.task, self.current == call.getString("id") else {
                call.reject("Disconnected")
                return
            }
            let message: URLSessionWebSocketTask.Message
            if let text = call.getString("text") { message = .string(text) }
            else if let binary = call.getString("binary"), let data = Data(base64Encoded: binary) {
                message = .data(data)
            } else { call.reject("Invalid frame"); return }
            socket.send(message) { error in
                if let error = error { call.reject(error.localizedDescription) }
                else { call.resolve() }
            }
        }
    }

    @objc public func disconnect(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.current == call.getString("id") {
                self.task?.cancel()
                self.task = nil
            }
            call.resolve()
        }
    }
    deinit { task?.cancel() }
}

enum MTQRImageDecoder {
    static func decode(image: UIImage) -> String? {
        guard let ciInput = CIImage(image: image) ?? image.cgImage.map({ CIImage(cgImage: $0) }) else {
            return nil
        }
        let detector = CIDetector(
            ofType: CIDetectorTypeQRCode,
            context: nil,
            options: [CIDetectorAccuracy: CIDetectorAccuracyHigh]
        )
        let candidates: [CIImage] = [
            ciInput,
            ciInput.applyingFilter("CIColorInvert")
        ]
        for ci in candidates {
            if let features = detector?.features(in: ci) as? [CIQRCodeFeature] {
                for f in features {
                    if let msg = f.messageString?.trimmingCharacters(in: .whitespacesAndNewlines), !msg.isEmpty {
                        return msg
                    }
                }
            }
        }
        return nil
    }
}

final class MTQRPhotoPickerHelper: NSObject, PHPickerViewControllerDelegate {
    private var completion: ((String?, String?) -> Void)?

    func present(from host: UIViewController, completion: @escaping (String?, String?) -> Void) {
        self.completion = completion
        var cfg = PHPickerConfiguration(photoLibrary: .shared())
        cfg.filter = .images
        cfg.selectionLimit = 1
        let picker = PHPickerViewController(configuration: cfg)
        picker.delegate = self
        host.present(picker, animated: true)
    }

    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        let cb = self.completion
        self.completion = nil
        guard let provider = results.first?.itemProvider,
              provider.canLoadObject(ofClass: UIImage.self) else {
            picker.dismiss(animated: true) {
                cb?(nil, "cancelled")
            }
            return
        }
        provider.loadObject(ofClass: UIImage.self) { object, _ in
            guard let img = object as? UIImage else {
                DispatchQueue.main.async {
                    picker.dismiss(animated: true) {
                        cb?(nil, "Không đọc được ảnh vừa chọn.")
                    }
                }
                return
            }
            let code = MTQRImageDecoder.decode(image: img)
            DispatchQueue.main.async {
                picker.dismiss(animated: true) {
                    if let val = code, !val.isEmpty {
                        UINotificationFeedbackGenerator().notificationOccurred(.success)
                        cb?(val, nil)
                    } else {
                        cb?(nil, "Không tìm thấy mã QR trong ảnh này.")
                    }
                }
            }
        }
    }
}

@objc(MTQRScannerPlugin)
public class MTQRScannerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MTQRScannerPlugin"
    public let jsName = "MTQRScanner"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pickImage", returnType: CAPPluginReturnPromise)
    ]

    private var activePhotoHelper: MTQRPhotoPickerHelper?

    private func resolveTopViewController() -> UIViewController? {
        if let root = self.bridge?.viewController {
            var top = root
            while let presented = top.presentedViewController {
                top = presented
            }
            return top
        }
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let activeScene = scenes.first(where: { $0.activationState == .foregroundActive }) ?? scenes.first
        guard var top = activeScene?.windows.first(where: { $0.isKeyWindow })?.rootViewController
                ?? activeScene?.windows.first?.rootViewController else {
            return nil
        }
        while let presented = top.presentedViewController {
            top = presented
        }
        return top
    }

    @objc public func scan(_ call: CAPPluginCall) {
        let status = AVCaptureDevice.authorizationStatus(for: .video)
        if status == .authorized {
            DispatchQueue.main.async { self.presentScanner(call: call) }
        } else if status == .notDetermined {
            AVCaptureDevice.requestAccess(for: .video) { granted in
                if granted {
                    DispatchQueue.main.async { self.presentScanner(call: call) }
                } else {
                    call.reject("Chưa cấp quyền Camera (Cài đặt → MinhThu Touchpad → Camera).")
                }
            }
        } else {
            call.reject("Chưa cấp quyền Camera (Cài đặt → MinhThu Touchpad → Camera).")
        }
    }

    @objc public func pickImage(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let host = self.resolveTopViewController() else {
                call.reject("Không mở được thư viện ảnh.")
                return
            }
            let helper = MTQRPhotoPickerHelper()
            self.activePhotoHelper = helper
            helper.present(from: host) { [weak self] code, errMsg in
                self?.activePhotoHelper = nil
                if let val = code, !val.isEmpty {
                    call.resolve(["value": val])
                } else {
                    call.reject(errMsg ?? "cancelled")
                }
            }
        }
    }

    private func presentScanner(call: CAPPluginCall) {
        guard let host = resolveTopViewController() else {
            call.reject("Không mở được màn hình quét QR.")
            return
        }
        let vc = MTQRScannerViewController()
        vc.modalPresentationStyle = .fullScreen
        vc.onComplete = { result in
            if let code = result, !code.isEmpty {
                call.resolve(["value": code])
            } else {
                call.reject("cancelled")
            }
        }
        host.present(vc, animated: true)
    }
}

class MTQRScannerViewController: UIViewController, AVCaptureMetadataOutputObjectsDelegate, PHPickerViewControllerDelegate {
    var onComplete: ((String?) -> Void)?
    private var captureSession: AVCaptureSession?
    private var videoDevice: AVCaptureDevice?
    private var previewLayer: AVCaptureVideoPreviewLayer?
    private var statusLabel: UILabel?
    private var torchBtn: UIButton?
    private var focusRing: UIView?
    private var cameraErrorMsg: String?
    private var finished = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black

        setupCaptureSession()
        setupOverlayUI()

        let tap = UITapGestureRecognizer(target: self, action: #selector(onTapFocus(_:)))
        tap.cancelsTouchesInView = false
        view.addGestureRecognizer(tap)
    }

    private func setupCaptureSession() {
        let session = AVCaptureSession()
        session.beginConfiguration()
        if session.canSetSessionPreset(.hd1920x1080) {
            session.sessionPreset = .hd1920x1080
        } else if session.canSetSessionPreset(.high) {
            session.sessionPreset = .high
        }

        guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back)
                ?? AVCaptureDevice.default(for: .video) else {
            session.commitConfiguration()
            cameraErrorMsg = "Không tìm thấy Camera sau — chọn Ảnh QR hoặc Nhập link."
            return
        }
        videoDevice = device

        try? device.lockForConfiguration()
        if device.isFocusModeSupported(.continuousAutoFocus) {
            device.focusMode = .continuousAutoFocus
        }
        if device.isAutoFocusRangeRestrictionSupported {
            device.autoFocusRangeRestriction = .near
        }
        if device.isSmoothAutoFocusSupported {
            device.isSmoothAutoFocusEnabled = true
        }
        if device.isExposureModeSupported(.continuousAutoExposure) {
            device.exposureMode = .continuousAutoExposure
        }
        device.unlockForConfiguration()

        guard let input = try? AVCaptureDeviceInput(device: device),
              session.canAddInput(input) else {
            session.commitConfiguration()
            cameraErrorMsg = "Không khởi tạo được Camera — thử Ảnh QR hoặc Nhập link."
            return
        }
        session.addInput(input)

        let output = AVCaptureMetadataOutput()
        guard session.canAddOutput(output) else {
            session.commitConfiguration()
            cameraErrorMsg = "Camera không hỗ trợ bộ đọc QR — thử Ảnh QR hoặc Nhập link."
            return
        }
        session.addOutput(output)
        output.setMetadataObjectsDelegate(self, queue: DispatchQueue.main)
        if output.availableMetadataObjectTypes.contains(.qr) {
            output.metadataObjectTypes = [.qr]
        } else if !output.availableMetadataObjectTypes.isEmpty {
            output.metadataObjectTypes = output.availableMetadataObjectTypes
        }
        output.rectOfInterest = CGRect(x: 0, y: 0, width: 1, height: 1)
        session.commitConfiguration()

        let preview = AVCaptureVideoPreviewLayer(session: session)
        preview.frame = view.bounds
        preview.videoGravity = .resizeAspectFill
        view.layer.insertSublayer(preview, at: 0)
        previewLayer = preview
        captureSession = session
    }

    private func setupOverlayUI() {
        let guide = UIView()
        guide.layer.borderColor = UIColor.systemTeal.cgColor
        guide.layer.borderWidth = 2.5
        guide.layer.cornerRadius = 16
        guide.isUserInteractionEnabled = false
        guide.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(guide)

        let lbl = UILabel()
        lbl.text = cameraErrorMsg ?? "Đưa camera vào mã QR (chạm để lấy nét)"
        lbl.textColor = .white
        lbl.font = .boldSystemFont(ofSize: 13.5)
        lbl.numberOfLines = 2
        lbl.backgroundColor = UIColor.black.withAlphaComponent(0.68)
        lbl.textAlignment = .center
        lbl.layer.cornerRadius = 10
        lbl.clipsToBounds = true
        lbl.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(lbl)
        statusLabel = lbl

        let ring = UIView(frame: CGRect(x: 0, y: 0, width: 64, height: 64))
        ring.layer.borderColor = UIColor.systemYellow.cgColor
        ring.layer.borderWidth = 2
        ring.layer.cornerRadius = 10
        ring.alpha = 0
        ring.isUserInteractionEnabled = false
        view.addSubview(ring)
        focusRing = ring

        let torch = UIButton(type: .system)
        torch.setTitle("🔦 Đèn", for: .normal)
        torch.setTitleColor(.white, for: .normal)
        torch.titleLabel?.font = .boldSystemFont(ofSize: 14)
        torch.backgroundColor = UIColor.black.withAlphaComponent(0.7)
        torch.layer.cornerRadius = 18
        torch.isHidden = !(videoDevice?.hasTorch ?? false)
        torch.translatesAutoresizingMaskIntoConstraints = false
        torch.addTarget(self, action: #selector(onTorchTap), for: .touchUpInside)
        view.addSubview(torch)
        torchBtn = torch

        let closeBtn = UIButton(type: .system)
        closeBtn.setTitle("✕ Đóng", for: .normal)
        closeBtn.setTitleColor(.white, for: .normal)
        closeBtn.titleLabel?.font = .boldSystemFont(ofSize: 15)
        closeBtn.backgroundColor = UIColor.black.withAlphaComponent(0.7)
        closeBtn.layer.cornerRadius = 18
        closeBtn.translatesAutoresizingMaskIntoConstraints = false
        closeBtn.addTarget(self, action: #selector(onCloseTap), for: .touchUpInside)
        view.addSubview(closeBtn)

        let pickBtn = UIButton(type: .system)
        pickBtn.setTitle("🖼 Ảnh QR", for: .normal)
        pickBtn.setTitleColor(.white, for: .normal)
        pickBtn.titleLabel?.font = .boldSystemFont(ofSize: 14)
        pickBtn.backgroundColor = UIColor.systemBlue.withAlphaComponent(0.88)
        pickBtn.layer.cornerRadius = 18
        pickBtn.translatesAutoresizingMaskIntoConstraints = false
        pickBtn.addTarget(self, action: #selector(onPickImageTap), for: .touchUpInside)
        view.addSubview(pickBtn)

        let manualBtn = UIButton(type: .system)
        manualBtn.setTitle("⌨️ Dán link", for: .normal)
        manualBtn.setTitleColor(.white, for: .normal)
        manualBtn.titleLabel?.font = .boldSystemFont(ofSize: 14)
        manualBtn.backgroundColor = UIColor.darkGray.withAlphaComponent(0.85)
        manualBtn.layer.cornerRadius = 18
        manualBtn.translatesAutoresizingMaskIntoConstraints = false
        manualBtn.addTarget(self, action: #selector(onManualTap), for: .touchUpInside)
        view.addSubview(manualBtn)

        NSLayoutConstraint.activate([
            guide.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            guide.centerYAnchor.constraint(equalTo: view.centerYAnchor, constant: -12),
            guide.widthAnchor.constraint(equalToConstant: 240),
            guide.heightAnchor.constraint(equalToConstant: 240),
            lbl.bottomAnchor.constraint(equalTo: guide.topAnchor, constant: -14),
            lbl.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            lbl.widthAnchor.constraint(lessThanOrEqualTo: view.widthAnchor, constant: -32),
            lbl.widthAnchor.constraint(greaterThanOrEqualToConstant: 250),
            lbl.heightAnchor.constraint(greaterThanOrEqualToConstant: 36),
            torch.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 14),
            torch.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
            torch.widthAnchor.constraint(equalToConstant: 92),
            torch.heightAnchor.constraint(equalToConstant: 36),
            closeBtn.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 14),
            closeBtn.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
            closeBtn.widthAnchor.constraint(equalToConstant: 92),
            closeBtn.heightAnchor.constraint(equalToConstant: 36),
            pickBtn.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -20),
            pickBtn.trailingAnchor.constraint(equalTo: view.centerXAnchor, constant: -8),
            pickBtn.widthAnchor.constraint(equalToConstant: 132),
            pickBtn.heightAnchor.constraint(equalToConstant: 42),
            manualBtn.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -20),
            manualBtn.leadingAnchor.constraint(equalTo: view.centerXAnchor, constant: 8),
            manualBtn.widthAnchor.constraint(equalToConstant: 132),
            manualBtn.heightAnchor.constraint(equalToConstant: 42)
        ])
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        if !finished, let session = captureSession, !session.isRunning {
            DispatchQueue.global(qos: .userInitiated).async {
                session.startRunning()
            }
        }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        previewLayer?.frame = view.bounds
        if let conn = previewLayer?.connection, conn.isVideoOrientationSupported {
            conn.videoOrientation = .portrait
        }
    }

    @objc private func onTapFocus(_ gr: UITapGestureRecognizer) {
        let pt = gr.location(in: view)
        guard let dev = videoDevice, let layer = previewLayer else { return }
        let devPt = layer.captureDevicePointConverted(fromLayerPoint: pt)
        try? dev.lockForConfiguration()
        if dev.isFocusPointOfInterestSupported {
            dev.focusPointOfInterest = devPt
            if dev.isFocusModeSupported(.continuousAutoFocus) {
                dev.focusMode = .continuousAutoFocus
            } else if dev.isFocusModeSupported(.autoFocus) {
                dev.focusMode = .autoFocus
            }
        }
        if dev.isExposurePointOfInterestSupported {
            dev.exposurePointOfInterest = devPt
            if dev.isExposureModeSupported(.continuousAutoExposure) {
                dev.exposureMode = .continuousAutoExposure
            }
        }
        dev.unlockForConfiguration()

        if let ring = focusRing {
            ring.center = pt
            ring.transform = CGAffineTransform(scaleX: 1.25, y: 1.25)
            ring.alpha = 1
            UIView.animate(withDuration: 0.35, animations: {
                ring.transform = .identity
            }) { _ in
                UIView.animate(withDuration: 0.3) { ring.alpha = 0 }
            }
        }
    }

    @objc private func onTorchTap() {
        guard let dev = videoDevice, dev.hasTorch else { return }
        try? dev.lockForConfiguration()
        let nextOn = (dev.torchMode != .on)
        dev.torchMode = nextOn ? .on : .off
        dev.unlockForConfiguration()
        torchBtn?.backgroundColor = nextOn
            ? UIColor.systemYellow.withAlphaComponent(0.85)
            : UIColor.black.withAlphaComponent(0.7)
        torchBtn?.setTitleColor(nextOn ? .black : .white, for: .normal)
    }

    @objc private func onPickImageTap() {
        var cfg = PHPickerConfiguration(photoLibrary: .shared())
        cfg.filter = .images
        cfg.selectionLimit = 1
        let picker = PHPickerViewController(configuration: cfg)
        picker.delegate = self
        present(picker, animated: true)
    }

    @objc private func onManualTap() {
        finish(with: "__MANUAL__")
    }

    @objc private func onCloseTap() {
        finish(with: nil)
    }

    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        guard let provider = results.first?.itemProvider,
              provider.canLoadObject(ofClass: UIImage.self) else {
            picker.dismiss(animated: true)
            return
        }
        statusLabel?.text = "Đang đọc mã QR từ ảnh..."
        provider.loadObject(ofClass: UIImage.self) { [weak self] object, _ in
            guard let img = object as? UIImage else {
                DispatchQueue.main.async {
                    picker.dismiss(animated: true)
                    self?.statusLabel?.text = "Không đọc được ảnh — thử chọn ảnh khác."
                }
                return
            }
            let code = MTQRImageDecoder.decode(image: img)
            DispatchQueue.main.async {
                picker.dismiss(animated: true) {
                    guard let self = self else { return }
                    if let val = code, !val.isEmpty {
                        UINotificationFeedbackGenerator().notificationOccurred(.success)
                        self.finish(with: val)
                    } else {
                        self.statusLabel?.text = "Không tìm thấy QR trong ảnh — thử chụp gần hoặc Dán link."
                    }
                }
            }
        }
    }

    func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput metadataObjects: [AVMetadataObject], from connection: AVCaptureConnection) {
        if finished { return }
        if let obj = metadataObjects.first as? AVMetadataMachineReadableCodeObject,
           let val = obj.stringValue, !val.isEmpty {
            UINotificationFeedbackGenerator().notificationOccurred(.success)
            finish(with: val)
        }
    }

    private func finish(with value: String?) {
        if finished { return }
        finished = true
        if let dev = videoDevice, dev.hasTorch, dev.torchMode == .on {
            try? dev.lockForConfiguration()
            dev.torchMode = .off
            dev.unlockForConfiguration()
        }
        let cb = onComplete
        onComplete = nil
        let session = captureSession
        DispatchQueue.global(qos: .userInitiated).async {
            if session?.isRunning == true { session?.stopRunning() }
        }
        if presentingViewController != nil {
            dismiss(animated: true) {
                cb?(value)
            }
        } else {
            cb?(value)
        }
    }
}

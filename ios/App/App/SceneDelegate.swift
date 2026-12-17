import UIKit
import Capacitor
import CoreMotion
import Speech
import AVFoundation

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

@objc(MTQRScannerPlugin)
public class MTQRScannerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MTQRScannerPlugin"
    public let jsName = "MTQRScanner"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise)
    ]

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

    private func presentScanner(call: CAPPluginCall) {
        guard let host = self.bridge?.viewController else {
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

class MTQRScannerViewController: UIViewController, AVCaptureMetadataOutputObjectsDelegate {
    var onComplete: ((String?) -> Void)?
    private var captureSession: AVCaptureSession?
    private var previewLayer: AVCaptureVideoPreviewLayer?
    private var finished = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black

        let session = AVCaptureSession()
        guard let device = AVCaptureDevice.default(for: .video),
              let input = try? AVCaptureDeviceInput(device: device),
              session.canAddInput(input) else {
            finish(with: nil)
            return
        }
        session.addInput(input)

        let output = AVCaptureMetadataOutput()
        if session.canAddOutput(output) {
            session.addOutput(output)
            output.setMetadataObjectsDelegate(self, queue: DispatchQueue.main)
            output.metadataObjectTypes = [.qr]
        }

        let preview = AVCaptureVideoPreviewLayer(session: session)
        preview.frame = view.bounds
        preview.videoGravity = .resizeAspectFill
        view.layer.addSublayer(preview)
        previewLayer = preview
        captureSession = session

        let guide = UIView()
        guide.layer.borderColor = UIColor.systemTeal.cgColor
        guide.layer.borderWidth = 2.5
        guide.layer.cornerRadius = 16
        guide.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(guide)

        let lbl = UILabel()
        lbl.text = "Đưa camera vào mã QR trên PC"
        lbl.textColor = .white
        lbl.font = .boldSystemFont(ofSize: 15)
        lbl.backgroundColor = UIColor.black.withAlphaComponent(0.6)
        lbl.textAlignment = .center
        lbl.layer.cornerRadius = 10
        lbl.clipsToBounds = true
        lbl.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(lbl)

        let closeBtn = UIButton(type: .system)
        closeBtn.setTitle("✕ Đóng", for: .normal)
        closeBtn.setTitleColor(.white, for: .normal)
        closeBtn.titleLabel?.font = .boldSystemFont(ofSize: 15)
        closeBtn.backgroundColor = UIColor.black.withAlphaComponent(0.7)
        closeBtn.layer.cornerRadius = 18
        closeBtn.translatesAutoresizingMaskIntoConstraints = false
        closeBtn.addTarget(self, action: #selector(onCloseTap), for: .touchUpInside)
        view.addSubview(closeBtn)

        NSLayoutConstraint.activate([
            guide.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            guide.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            guide.widthAnchor.constraint(equalToConstant: 240),
            guide.heightAnchor.constraint(equalToConstant: 240),
            lbl.bottomAnchor.constraint(equalTo: guide.topAnchor, constant: -18),
            lbl.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            lbl.widthAnchor.constraint(equalToConstant: 260),
            lbl.heightAnchor.constraint(equalToConstant: 34),
            closeBtn.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 14),
            closeBtn.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
            closeBtn.widthAnchor.constraint(equalToConstant: 92),
            closeBtn.heightAnchor.constraint(equalToConstant: 36)
        ])

        DispatchQueue.global(qos: .userInitiated).async {
            session.startRunning()
        }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        previewLayer?.frame = view.bounds
    }

    @objc private func onCloseTap() {
        finish(with: nil)
    }

    func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput metadataObjects: [AVMetadataObject], from connection: AVCaptureConnection) {
        if finished { return }
        if let obj = metadataObjects.first as? AVMetadataMachineReadableCodeObject,
           let val = obj.stringValue, !val.isEmpty {
            finish(with: val)
        }
    }

    private func finish(with value: String?) {
        if finished { return }
        finished = true
        let session = captureSession
        DispatchQueue.global(qos: .userInitiated).async {
            if session?.isRunning == true { session?.stopRunning() }
        }
        dismiss(animated: true) { [weak self] in
            self?.onComplete?(value)
        }
    }
}

class MTBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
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

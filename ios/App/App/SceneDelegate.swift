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

class MTBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(MTNetworkPlugin())
        bridge?.registerPluginInstance(MTChannelPlugin())
        bridge?.registerPluginInstance(MTMotionPlugin())
        bridge?.registerPluginInstance(MTSpeechPlugin())
        bridge?.registerPluginInstance(MTClipboardPlugin())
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

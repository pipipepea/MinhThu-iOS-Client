import UIKit
import Capacitor
import CoreMotion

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

class MTBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(MTMotionPlugin())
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

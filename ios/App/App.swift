import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: "Room", sessionRole: session.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = RoomViewController()
        window.makeKeyAndVisible()
        self.window = window
    }

    private var room: RoomViewController? { window?.rootViewController as? RoomViewController }
    func sceneDidBecomeActive(_ scene: UIScene) { room?.goOn() }
    func sceneWillResignActive(_ scene: UIScene) { room?.hold() }
}

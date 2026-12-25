# Real Vehicle Integration: Apple CarPlay & Android Auto

Web browsers (and standalone WebViews) **cannot** project directly onto a vehicle's built-in Apple CarPlay or Android Auto head unit due to Apple and Google driver-safety restrictions.

CraftNavi includes a **Vehicle Dashboard Preview (HUD)** mode in the web app for phones/tablets mounted on a dashboard, **plus** the following native integration path for real vehicles:

## 1. Android Auto (`craftnavi-android.apk`)

The GitHub Actions release workflow (`.github/workflows/release.yml`) already injects:
- `ACCESS_FINE_LOCATION` & `ACCESS_COARSE_LOCATION` runtime permissions
- `res/xml/automotive_app_desc.xml` declaring `<uses name="template" />`
- `<meta-data android:name="com.google.android.gms.car.application" android:resource="@xml/automotive_app_desc" />`

To complete real Android Auto head-unit rendering:
1. Add `androidx.car.app:app` to `android/app/build.gradle`.
2. Implement a `CarAppService` returning a `Session` with `NavigationTemplate` (and optionally `SurfaceCallback` to render the MapLibre GL native map onto the car display).
3. Test locally using **Android Auto Desktop Head Unit (DHU)** with Android Auto Developer Mode enabled.
4. Submit to **Google Play** under the Navigation app category for review.

## 2. Apple CarPlay (iOS Native Shell)

Real Apple CarPlay requires macOS + Xcode + an **Apple Developer Program** account:
1. Request the **Navigation (`com.apple.developer.carplay-navigation`)** entitlement from Apple.
2. Add a Capacitor iOS project (`npx cap add ios`).
3. Configure `UIApplicationSceneManifest` in `Info.plist` with `CPTemplateApplicationSceneSessionRoleApplication`.
4. Implement a Swift `CPTemplateApplicationSceneDelegate` using `CPMapTemplate` and `CPNavigationSession` bridged to CraftNavi's route/turn state.
5. Test with the **Xcode CarPlay Simulator**, then submit for App Store review.

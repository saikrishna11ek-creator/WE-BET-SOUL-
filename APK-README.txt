I . BET . IA  -  ANDROID APP (APK)
===================================
The app shows your live game (https://we-bet-soul.onrender.com/). If the phone is offline it opens the
built-in copy so you can still practice against bots. Voice chat asks for microphone permission.

GET THE APK IN 5 STEPS (GitHub builds it for you, free, nothing to install)
 1. Unzip this file. You get a folder "android" and a folder ".github".
 2. Open your GitHub repository (WE-BET-SOUL-) > Add file > Upload files.
 3. Drag BOTH folders ("android" and ".github") into the page and press "Commit changes".
    (If your computer hides the .github folder, turn on "Show hidden items" in File Explorer.)
 4. Open the "Actions" tab > "Build Android APK" > "Run workflow". Wait about 5 minutes until it is green.
 5. Open the finished run > "Artifacts" > download "IBETIA-apk" (a zip). Unzip it: app-debug.apk is your app.
    Send it to your phone and open it. Allow "install unknown apps" if Android asks.

Notes
 - Render redeploys when you commit; that is harmless.
 - The first APK build can take a few minutes. If a step turns red, send me a screenshot of the error.
 - If your game address ever changes, edit GAME_URL in
   android/app/src/main/java/com/skccreations/ibetia/MainActivity.java and run the workflow again.
 - Install without an APK: open the game address in Chrome on Android > menu > Install app. On a PC use Chrome or
   Edge and click the install icon in the address bar. On iPhone: Share > Add to Home Screen.

I . BET . IA  -  ONLINE MULTIPLAYER (anyone, anywhere, with a room code)
=========================================================================

Files (keep all three in the SAME folder):
  server.js     the game server (needs only Node.js, no npm packages)
  index.html    the game itself (the server sends this page to players)
  package.json  tells hosting services how to start the server

HOW IT WORKS
  One person opens your game's web address and presses "Create room". They get a
  5-letter room code. Anyone in the world opens the same address, types the code
  and presses "Join room". 3-6 players. The server decides every result, and each
  player only receives their own cards.

OPTION A - free hosting (players anywhere)
  1. Put the 3 files in a GitHub repository (github.com > New repository > upload files).
  2. On render.com: New > Web Service > connect that repository.
     Runtime: Node.   Build command: leave empty.   Start command:  node server.js
     Plan: Free.  Press Create.   (Other hosts such as Railway or Fly.io work the same way.)
  3. After it deploys you get an address like  https://yourgame.onrender.com
     Open it, Create room, send the code to your friends. Done.
  Notes: on a free plan the server sleeps when nobody uses it (first load can take a minute)
  and games are kept in memory, so a restart ends running games. The buttons on the hosting
  site may look slightly different from these steps.

OPTION B - on your own computer
  1. Install Node.js (nodejs.org).
  2. In this folder run:   node server.js
  3. Open http://localhost:3000   (for friends in other places, share it with a tunnel tool
     such as cloudflared or ngrok).

IF THE PAGE AND THE SERVER ARE ON DIFFERENT ADDRESSES
  Open index.html in a text editor, find   SERVER_URL=""   and put your server address,
  for example   SERVER_URL="wss://yourgame.onrender.com"

"Play with bots" works everywhere, even without the server.

WHAT'S NEW IN THIS VERSION (re-upload BOTH server.js and index.html)
  - Leave button (door icon): go back to the home screen. During a game you have 30 seconds to
    rejoin with the same room code and name; after that you are out and your cards go to the market.
  - Voice chat (microphone button): needs the online server and a browser that allows the microphone
    (the https address from Render is fine). It connects players directly using a free public STUN
    server, so on some mobile or office networks it may not connect (that would need a TURN server).
  - Text chat and stickers (chat bubble button).
  - Starting coins = cards each + 3. Extra cards and cards of eliminated players go to the market.

# Never-Word

### Elevator pitch

Do you want to battle it out with your friends and prove who is the master of English? In NeverWord your goal is to never spell a word, but don't spell a never-word. A never-word is a group of letters that can never become a word, like "Qezx." You and your opponent take turns adding letters until 1) someone spells a real word and loses or 2) someone calls bluff. When someone calls bluff, the opponent has to say what word can be spelled starting with the current letters, if they can't think of anything, they lose.

### Design

![Design image](Startupdiagrams.jpg)


### Key features

- Players take turns typing a letter and the game checks if the letters spell a word. If a word is spelled the player who finished the word loses.
- On your turn you can call bluff if you believe there is no word that starts with those letters. The result screens report whether the other player admitted, failed to find a word, or submitted a valid word.
- A leaderboard containing the longest words spelled in the game. For a bluff response, only the shortest valid word prefix is recorded.
- A menu where you may press start game or join game, if you press start game you get a code and if you press join you must enter a code.

### Technologies

I am going to use the required technologies in the following ways.

- **HTML** - Structure the UI, such as current letters, whose turn it is, the menu, and the leaderboard.
- **CSS** - Make the game look visually appealing
- **React** - Changes between screens and changes between player turns
- **Service** - DataMuse https://www.datamuse.com/api/ This will be used to check if the current letters spell a word, or to check if a word is real when you counter a bluff by typing a word starting with the current letters.
- **DB/Login** - Stores a leaderboard of the longest words ever spelled in the game. If you create a word over ten letters it will prompt you to put your name next to it on the leaderboard.
- **WebSocket** - Coordinates room creation, turn updates, bluff challenges, and game results between two players.

### Run the room-code flow locally

Start the backend in one terminal:

```powershell
cd service
node index.js
```

After it prints `Listening on port 4000`, start the frontend from the project root in a second terminal:

```powershell
npm run dev
```

Open the Vite URL, select **Start Game**, and share the displayed room code. In another browser window, enter that code and select **Join Game**; both players should reach the game screen, with the host taking the first turn. The inactive player cannot enter a letter and sees whose turn it is. Calling bluff sends the other player to the word-response screen; after the response, each player is sent to the appropriate result screen. Completing a real word takes the active player to the loser screen and the other player to the winner screen. If a player leaves during a game, the remaining player is notified and wins by default. **Play Again With Same Players** resets the same room and starts a new round with the original starter going first. An invalid code displays `room does not exist`. When the host leaves the waiting room, the room code is removed.

## 🚀 Specification Deliverable

> [!NOTE]
> Fill in this sections as the submission artifact for this deliverable. You can refer to this [example](https://github.com/webprogramming260/startup-example/blob/main/README.md) for inspiration.

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [X] I completed the prerequisites for this deliverable (Git commit requirement)
- [X] Proper use of Markdown
- [X] A concise and compelling elevator pitch
- [X] Description of key features
- [X] Description of how you will use each technology including your 3rd party API and use of WebSocket
- [X] One or more rough sketches of your application. Images must be embedded in this file using Markdown image references.

## 🚀 AWS deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [X] **Rented EC2 server** - Did a t3 nano
- [X] **Leased domain name** - I bought the domain neverword.click
- [X] **Server accessible** from my domain: (https://neverword.click) - Let's go!

## 🚀 HTML deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [X] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits)
- [X] **HTML pages** - The home, game, rules, leaderboard, and round-result screens are rendered by the app.
- [X] **Proper HTML element usage** - I used headers, footers, main, and all that jazz
- [X] **Links** - React Router changes screens without reloading the page.
- [X] **Text** - Yes there is text to explain everything
- [X] **3rd party API placeholder** - The only "placeholder" I have is I will have java search through an api to see if an input is ina dictionary
- [X] **Images** - I have a big red button
- [X] **Login placeholder** - I have an option to put a username if you want to submit your name to the leaderboard
- [X] **DB data placeholder** - I have a leaderboard with placeholder data
- [X] **WebSocket placeholder** - It will show you what your opponent entered

## 🚀 CSS deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [X] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits)
- [X] **Visually appealing colors and layout. No overflowing elements.** - It's very pretty now, a blue theme
- [X] **Use of a CSS framework** - I used bootstrap
- [X] **All visual elements styled using CSS** - Everything is CSS'd
- [X] **Responsive to window resizing using flexbox and/or grid display** -Used flex
- [X] **Use of a imported font** - I imported a font for the NEVERWORD title at the top of the screen
- [X] **Use of different types of selectors including element, class, ID, and pseudo selectors** - I used many different selectors to call it

## 🚀 React part 1: Routing deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [X] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits)
- [X] **Bundled using Vite** - I did all the terminal stuff. Don't really remember how it worked
- [X] **Components** - Everything is in a jsx file now so it can switch between components
- [X] **Router** - It switches between screens without reloading

## 🚀 React part 2: Reactivity deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [X] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits)
- [X] **All functionality implemented or mocked out** - A lot of mocking since the majority of the coding will have to do with APIs and online functionality but you can functionaly play the game locally against yourself or a local friend
- [X] **Hooks** - I used reactstate and effect

## 🚀 Service deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [X] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits) Yessir
- [X] **Node.js/Express HTTP service** - Yes I followed instructions
- [X] **Static middleware for frontend** - Yes I followed instructions
- [X] **Calls to third party endpoints** - I used a dictionary API to check if your word is a real word
- [X] **Backend service endpoints** - Yes I followed instructions
- [X] **Frontend calls service endpoints** - Yes I followed instructions
- [X] **Supports registration, login, logout, and restricted endpoint** - Yes, I added login and registration as an option at the home page and as an option for at the end if you want to submit to your leaderboard
- [X] **Uses BCrypt to hash passwords** - Yes I followed instructions

## 🚀 DB deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [X] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits)
- [X] **Stores data in MongoDB** - I have a leaderboard of all the longest words that have been played
- [X] **Stores credentials in MongoDB** - The username and passwords are stored on mongoDB with the passwords being hashed.

## 🚀 WebSocket deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [ ] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits)
- [ ] **Backend listens for WebSocket connection** - I did not complete this part of the deliverable.
- [ ] **Frontend makes WebSocket connection** - I did not complete this part of the deliverable.
- [ ] **Data sent over WebSocket connection** - I did not complete this part of the deliverable.
- [ ] **WebSocket data displayed** - I did not complete this part of the deliverable.
- [ ] **Application is fully functional** - I did not complete this part of the deliverable.

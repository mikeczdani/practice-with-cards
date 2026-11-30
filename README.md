# Cloud Practice Cards

A single-page quiz app for practicing exam questions. Upload a question bank (JSON), answer one question at a time, and earn XP, streaks and ranks as you go. It was built for a cloud computing course (OpenStack, AWS, Azure), but it works with any question bank that follows the format below.

The UI is in Hungarian. There is no build step and no backend: it is plain HTML, CSS and JavaScript.

## Features

- **Two question types:** multiple choice (`mcq`) and matching (`matching`).
- **Question bank upload:** drag and drop or pick a `.json` file. The bank is validated on upload and saved in the browser (`localStorage`), so you only upload it once per browser.
- **Category filter and shuffle:** practice a single topic or the whole bank. Questions and multiple-choice options can be shuffled.
- **Matching questions:** each right-hand option can be used once. Options already picked in another row are hidden. After checking, wrong rows show the correct answer.
- **Gamification:**
  - +25 XP for every correct answer, saved between sessions.
  - 20 ranks, from `NOVICE` to `APEX` (16,500 XP), with a progress bar to the next rank.
  - Streak badge above the card, a pulsing card glow, a colored side strip and milestone animations at 3, 5, 10, 15 and 20+ correct answers in a row.
- **Results screen:** score, and wrong answers grouped by category. You can retry only the questions you got wrong.
- **Resume:** open the bank upload screen at any time and return to exactly where you were.
- **Light and dark theme:** toggle in the top right corner, remembered between visits.
- **Keyboard shortcuts:** `1`-`9` select an option, `Enter` checks the answer or moves to the next question.
- **AI prompt helper:** a `PROMPT` button on the upload screen copies a ready-made prompt to the clipboard. Give it to an AI together with your notes to generate a question bank in the right format.

## Getting started

No installation is needed. Open `index.html` in a browser, or serve the folder with any static server.

The page loads Tailwind CSS and Google Fonts from a CDN, so an internet connection is required for the styling and fonts.

### Deploying

The app is static, so it can be hosted anywhere (Cloudflare Pages, GitHub Pages, Netlify and so on). Publish these three files:

- `index.html`
- `app.js`
- `styles.css`

The question bank is not part of the deployment. Users upload it in the app.

## Question bank format

The file is a JSON object with a `questions` array. Multiple choice and matching questions look like this:

```json
{
  "title": "Course name - Question bank (2 questions)",
  "version": "1.0",
  "totalQuestions": 2,
  "questions": [
    {
      "id": 1,
      "type": "mcq",
      "category": "Nova",
      "question": "Which Nova action completely frees the compute node resources?",
      "options": ["Pause", "Suspend", "Stop (SHUTOFF)", "Shelve (SHELVED_OFFLOADED)"],
      "correctAnswer": 3,
      "explanation": "Only Shelve removes the instance from the compute node."
    },
    {
      "id": 2,
      "type": "matching",
      "category": "OpenStack basics",
      "question": "Match the OpenStack services with their AWS equivalent.",
      "leftItems": [
        { "id": "1", "text": "Keystone" },
        { "id": "2", "text": "Glance" },
        { "id": "3", "text": "Cinder" }
      ],
      "rightItems": [
        { "id": "A", "text": "AWS EBS" },
        { "id": "B", "text": "AWS IAM" },
        { "id": "C", "text": "AWS AMI" }
      ],
      "correctMatches": { "1": "B", "2": "C", "3": "A" },
      "explanation": "Keystone = IAM, Glance = AMI, Cinder = EBS."
    }
  ]
}
```

| Field | Applies to | Description |
|---|---|---|
| `id` | all | Unique number, counting up from 1 |
| `type` | all | `"mcq"` or `"matching"` |
| `category` | all | Topic name, used by the category filter |
| `question` | all | Question text |
| `explanation` | all | Shown after checking the answer |
| `options` | mcq | At least 2 answer texts (4 recommended) |
| `correctAnswer` | mcq | Zero-based index of the correct option |
| `leftItems` / `rightItems` | matching | Lists of `{ "id", "text" }`. Use `"1", "2", ...` on the left and `"A", "B", ...` on the right |
| `correctMatches` | matching | Maps each left id to its right id. The mapping should be one to one |

The upload is rejected with a message pointing to the first invalid question if a required field is missing or the type is unknown.

### Generating a bank with AI

1. Open the upload screen and click **PROMPT**. The prompt is copied to the clipboard.
2. Paste it into an AI assistant and attach your notes or slides.
3. Save the JSON it returns as a `.json` file and upload it.

## Project structure

```
.
├── index.html   # Markup and layout (Tailwind via CDN)
├── app.js       # Quiz logic, state, scoring, ranks, streaks, upload
├── styles.css   # Custom styles, animations, light theme overrides
└── README.md
```

## Customizing

- **XP per correct answer:** `XP_PER_CORRECT` in `app.js`.
- **Ranks and thresholds:** the `RANKS` array in `app.js`.
- **Streak milestones:** `MILESTONE_LABELS` and `isMilestoneStreak` in `app.js`.
- **Generation prompt:** `buildBankPrompt` in `app.js`.
- **Colors:** `styles.css`. The dark theme uses neutral grays, and light theme overrides sit under `html.light`.

## Data and privacy

Everything runs in the browser. The question bank, XP and theme choice are stored in `localStorage` under the keys `zh-practice-bank`, `zh-practice-xp` and `zh-practice-theme`. Nothing is sent to a server. Clearing the site data resets them.

## Browser support

Any current version of Chrome, Edge, Firefox or Safari. Clipboard copy needs a secure context (HTTPS or `localhost`), with a fallback for other cases.

## License

No license has been specified for this project.

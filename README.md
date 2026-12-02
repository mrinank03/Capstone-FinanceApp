# FinCraft

**A 3D city where you learn personal finance by living it.** Fictional money, real consequences.

![The FinCraft city, showing the HUD, the player and the fairground](assets/screenshot.png)

FinCraft is for ages 12 and up. Instead of reading lessons, you earn, save, borrow and invest in a small city, and the money decisions you make stick with you. Break a fixed deposit early and the interest you were counting on disappears. Only then does someone explain why.

Every lesson follows the same order: **a situation, your decision, the consequence, an explanation, then a quiz.** The quiz checks what you learned. It never does the teaching.

It is a university capstone project.

## The curriculum

Eight levels, each opening one part of personal finance. You pass a level by completing its objectives and a quiz.

| Level | Topic | The question it answers |
|---|---|---|
| 0 | Financial Foundations | What is left after I get paid? |
| 1 | Savings & Banking | What does a savings account do for me? |
| 2 | Fixed Deposits | Why would I lock away my own money? |
| 3 | Loans, Credit & EMIs | What does borrowed money really cost? |
| 4 | Taxes & Rental Income | Where did the rest of my salary go? |
| 5 | Investing Basics | What kinds of things can I invest in? |
| 6 | Equities, Debt & SIP | How do they behave, and how do I invest steadily? |
| 7 | Portfolio Management | How do I combine all of it? |

Four narrators guide you: **Fin** for the big picture, **Benny** for banking, **Milo** for investing and **Rex** for property.

## What works today

The game is playable from Level 0 to Level 7.

- **The city:** roads, traffic, pedestrians and buildings you walk into, with three camera modes
- **Banking:** savings interest, fixed deposits, loans with EMIs, and a credit card
- **Property:** buy with a loan, rent it out, sell it, and see it appear in the city
- **Tax:** progressive income tax with the working shown, plus capital gains
- **Investing:** index funds, mutual funds, commodities, equities, debt, crypto and SIPs, in a live simulated market
- **Career:** pick a job at the Job Centre (new ones every level, compare and switch), then click Work once a month to collect your salary (miss the month, lose the pay)
- **Side jobs:** 12 jobs in a Gigs phone app, played on the phone, at a building or across the city
- **Extras:** side quests, minigames, achievements and an in-game phone that grows as you level up
- **Time:** the world moves on while you are away, slowly and with a limit, and you get a summary when you return
- **AI:** quizzes, lessons and advice from Gemini, then Groq, then built-in content, so the game works with no API key

## Where it is going

- **Better jobs:** the jobs for Levels 0 and 1 are finished. Everything from Level 2 up is being rebuilt so that each job is properly interactive and teaches its own level.
- **More tests:** only the AI layer has automated tests so far.

## Built with

React, Vite and React Three Fiber on the front end. Express, a simulation worker and MongoDB with Prisma on the back end. It is a TypeScript monorepo using npm workspaces and Turborepo.

## License

MIT

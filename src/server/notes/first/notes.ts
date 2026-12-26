/* What the written notes of someone's first project say, in the Markdown of note-md.ts. Between them they use everything a note can hold.
   in: the folder of the project it goes into ("" is the project itself). The canvases, slides and lesson beside them are the .json files here. */
export const FOLDERS = ["Class notes", "Study", "Plans", "Drawings", "Talks", "Lessons"];

export const NOTES: { title: string; in: string; tags?: string[]; pinned?: true; md: string }[] = [
  { title: "Start here", in: "", pinned: true, md: String.raw`
This project is yours. Everything in it is an example: change it, copy it, or delete the lot.

::: columns 2
### Take a look
- **Class notes**: a lecture, a Cornell page and a lab report with code that runs
- **Study**: explain it simply, an exam plan, a problem in four steps
- **Plans**: a week, a group project, what to do first
+++
### And these
- **Drawings**: two canvases to draw on
- **Talks**: slides you can present
- **Lessons**: chapters, things to try, quizzes and an exam
:::

## Five things to try
- [x] Open Spacebar
- [ ] Type / on an empty line to add anything
- [ ] Open the lab report and press Run
- [ ] Open the slides and present them
- [ ] Take the lesson and pass its exam

::: tip
Select some words and a small bar appears. Ask it to fix, shorten, translate or explain them.
:::

::: columns 2
### Shortcuts
| Keys | What |
|---|---|
| Ctrl or ⌘ + B | **Bold** |
| Ctrl or ⌘ + I | *Italic* |
| / | Add a block |
+++
### Good to know
- Everything saves by itself
- It works offline
- Your notes are on every device you sign in on
:::
` },

  { title: "Lecture: why the sky is blue", in: "Class notes", tags: ["physics"], md: String.raw`
Light from the sun is every colour at once. The air sorts it out.

::: columns 2
### Blue
Short waves, about 450 nm. Air throws them in **every** direction, so blue comes at you from the whole sky.
+++
### Red
Long waves, about 700 nm. They go mostly ==straight through==.
:::

## How much more?
Small particles scatter light by the fourth power of its wavelength:

$$
I \propto \frac{1}{\lambda^4}
$$

So blue is scattered this many times more than red:

$$
\begin{aligned} \frac{I_{\text{blue}}}{I_{\text{red}}} &= \left(\frac{700}{450}\right)^4 \\ &\approx 5.9 \end{aligned}
$$

::: key
Nearly **six times** more blue than red reaches you from the sky.
:::

## At sunset
${"```"}mermaid
flowchart LR
  A[Low sun] --> B[Light crosses more air]
  B --> C[Blue is scattered away]
  C --> D[Red is left]
${"```"}

| When | Way through the air | Colour of the sun |
|---|---|---|
| Noon | Short | White |
| Late afternoon | Longer | Yellow |
| Sunset | Up to 40 times longer | Red |

::: warn
It isn't the sea reflecting. The sky is blue over deserts too.
:::

::: question
Violet is even shorter than blue. Why isn't the sky violet?
:::

Our eyes see violet badly, and the sun sends less of it.
` },

  { title: "Cornell notes: why we forget", in: "Class notes", tags: ["psychology"], md: String.raw`
::: columns 2
### Questions
**How fast do we forget?**

**What slows it down?**

**Why does rereading feel good?**
+++
### Notes
- Ebbinghaus, 1885: learned lists of nonsense, then tested himself
- Most of it goes in the ==first day==
- Trying to remember works better than reading again
- Spread it out: a day, three days, a week
- Rereading feels easy. Easy isn't the same as learned
:::

---

### In three lines
We forget fast at first, then slowly. Testing yourself stops it. A little today and a little on Friday beats a lot tonight.
` },

  { title: "Lab report: a pendulum", in: "Class notes", tags: ["physics", "lab"], md: String.raw`
**Question.** Does a heavier weight swing slower?

**Idea.** For small swings the time only depends on the length:

$$
T = 2\pi\sqrt{\frac{L}{g}}
$$

## What we measured
| Length | 50 g | 200 g | Formula |
|---|---:|---:|---:|
| 0.25 m | 1.01 s | 1.00 s | 1.00 s |
| 0.50 m | 1.42 s | 1.43 s | 1.42 s |
| 1.00 m | 2.00 s | 2.01 s | 2.01 s |

## Check it
Press **Run**. Change a length and run it again.

${"```"}python
from math import pi, sqrt

for length in [0.25, 0.5, 1.0, 2.0]:
    t = 2 * pi * sqrt(length / 9.81)
    print(f"{length:.2f} m  ->  {t:.2f} s")
${"```"}

The same in JavaScript:

${"```"}js
for (const m of [0.25, 0.5, 1, 2]) {
  const t = 2 * Math.PI * Math.sqrt(m / 9.81);
  console.log(m, "m ->", t.toFixed(2), "s");
}
${"```"}

::: key
The weight changed nothing. To make it twice as slow, make it four times as long.
:::

### Next time
- [x] Time ten swings, not one
- [ ] Try a swing that is far too big
- [ ] Film it
` },

  { title: "Explain it simply: a fridge", in: "Study", md: String.raw`
Write it for someone who is ten. Where you get stuck is what you don't know yet.

### 1. Say it simply
A fridge doesn't make cold. It carries heat from the inside to the outside. That is why the back is warm.

### 2. Where I got stuck
::: question
How can it take heat from something that is already cold?
:::

### 3. Look it up
A liquid inside the pipes boils at about −25 °C. Boiling takes heat, even from cold milk. Then a pump squeezes the gas, it gets hot, and it gives that heat to the kitchen.

### 4. Say it again
> It's a sponge for heat. It soaks some up inside, gets wrung out behind, and goes back for more.
` },

  { title: "Exam plan: biology", in: "Study", tags: ["exam"], md: String.raw`
**Friday, 9:00, room 204.** Bring a pen that works, and another one.

| Topic | How sure am I? | When |
|---|---|---|
| Cells | <span style="color: #2f9e44">Good</span> | Thursday, quick look |
| Genes | <span style="color: #e8590c">So-so</span> | Tuesday |
| Evolution | <span style="color: #2f9e44">Good</span> | Thursday, quick look |
| Kidneys | <span style="color: #e03131">Help</span> | Monday and Wednesday |

::: columns 2
### Must know
- [x] Parts of a cell
- [ ] DNA to protein, in order
- [ ] What a kidney does all day
+++
### Test me
1. What does a ribosome make?
2. Why do we have two copies of a gene?
3. Where does the water go?
:::

::: tip
Answer without looking. Then look.
:::
` },

  { title: "Solve it in four steps", in: "Study", tags: ["maths"], md: String.raw`
**The problem.** You have 40 m of fence and a wall. What is the biggest garden you can close in?

### 1. Understand
Three sides of fence, the wall is the fourth. Two sides are $x$, one is $40 - 2x$.

### 2. Plan
Write the area with only $x$ in it. Find the top of the curve.

### 3. Do it
$$
\begin{aligned} A &= x(40 - 2x) = 40x - 2x^2 \\ A' &= 40 - 4x = 0 \\ x &= 10 \end{aligned}
$$

So 10 m, 20 m, 10 m: an area of $200\ \text{m}^2$.

### 4. Look back
::: key
A square would give about $178\ \text{m}^2$. With a wall, make it **twice as long as it is deep**.
:::
` },

  { title: "My week", in: "Plans", md: String.raw`
| | Morning | Afternoon | Evening |
|---|---|---|---|
| **Mon** | Maths | Kidneys again | Run |
| **Tue** | Physics lab | Genes | Call home |
| **Wed** | Maths | Group project | Kidneys, last time |
| **Thu** | Library | Quick look at it all | Sleep early |
| **Fri** | ==Biology exam== | Nothing. On purpose | Film |

::: columns 2
### Has to happen
- [ ] Hand in the lab report
- [ ] Book the room for Wednesday
- [x] Buy a second pen
+++
### Would be nice
- [ ] Laundry
- [ ] Reply to Mina
- [ ] Learn one song
:::
` },

  { title: "Group project: a better canteen", in: "Plans", tags: ["group"], md: String.raw`
**Due in three weeks.** Meet on Wednesday, two o'clock, same table.

### Who does what
| What | Who | By | Done |
|---|---|---|---|
| Ask 50 people | Lin | Week 1 | Yes |
| Count the queue | Dara | Week 1 | Yes |
| Draw the new plan | Maya | Week 2 | Almost |
| Slides | Everyone | Week 3 | No |

### How it goes
${"```"}mermaid
flowchart LR
  Ask --> Count --> Draw --> Test
  Test -->|too slow| Draw
  Test -->|works| Present
${"```"}

### Decided
- Two queues, not one
- Pay first, then take the food

::: question
Does the kitchen know we are doing this?
:::
` },

  { title: "What first?", in: "Plans", md: String.raw`
::: columns 2
### Now
Matters, and can't wait
- [ ] Lab report, due tomorrow
- [ ] Room for Wednesday
+++
### Plan it
Matters, but not today
- [ ] Biology, a little every day
- [ ] Find a summer job
:::

::: columns 2
### Quick
Can't wait, hardly matters
- [ ] Reply to the group chat
+++
### Skip
Neither
- [x] ~~New colours for all my folders~~
:::
` },
];

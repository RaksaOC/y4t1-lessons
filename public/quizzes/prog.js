/* Chapter quiz for Programming for Space Science. */
window.QUIZ_BANK = {
  subject: 'prog', page: 'prog.html',
  chapters: {
    1: [
      { t: 'mc', q: 'A loop goes over Mercury, Venus, Earth, Mars, Jupiter. It runs break when planet is "Mars", and prints the planet after that check. What is printed?',
        o: ['Mercury, Venus, Earth', 'Mercury, Venus, Earth, Jupiter', 'Mercury, Venus, Earth, Mars', 'All five planets'], a: 0,
        why: 'break leaves the loop for good, so Jupiter is never reached. Skipping only Mars would need continue.' },
      { t: 'match', q: 'Match each word to what it does in a loop.',
        pairs: [['break', 'Leaves the loop'], ['continue', 'Goes straight to the next item'], ['pass', 'Nothing: the next line runs as usual']],
        why: 'pass is only a placeholder where Python needs a statement.' },
      { t: 'mc', q: 'The user types 3. What does print(input() * 4) show?',
        o: ['3333', '12', '12.0', 'An error'], a: 0,
        why: 'input() returns the string "3", and a string times 4 is repeated. float(input()) * 4 gives 12.0.' },
      { t: 'fill', q: 'Work out each value.',
        text: '10 // 3 = {0}, 10 % 3 = {1}, 2 ** 5 = {2}',
        blanks: [{ num: 3, tol: 0 }, { num: 1, tol: 0 }, { num: 32, tol: 0 }],
        why: 'Floor division, remainder and power.' },
      { t: 'tf', q: 'True or false?',
        s: [['A tuple can be changed after you create it.', false], ['The set {1, "apple", True} has two items.', true], ['10 / 5 gives the float 2.0.', true]],
        why: 'Tuples are immutable, True equals 1 so the set drops it, and / always gives a float.' },
      { t: 'mc', q: 'In the mission control exercise, what happens if you increase mission_duration each hour instead of mission_time?',
        o: ['The time limit never ends the loop; only running out of fuel or distance does', 'The loop stops after one hour', 'The fuel goes down twice as fast', 'Python gives a syntax error'], a: 0,
        why: 'mission_time stays 0, so mission_time <= mission_duration is always true. The break is then the only way out.' },
      { t: 'order', q: 'Put the venv setup in order.',
        items: ['python -m venv .venv', 'source .venv/bin/activate', 'pip install jupyterlab', 'pip freeze > requirements.txt'],
        why: 'Create, activate, install, then save the versions. Installing before activating puts packages in the wrong Python.' }
    ]
  }
};

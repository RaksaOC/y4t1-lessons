/* Final exam for Introduction to Aerospace Engineering. */
window.QUIZ_BANK = {
  subject: 'aero', page: 'aero.html', course: 'Introduction to Aerospace Engineering',
  exam: {
    minutes: 25, pass: 60,
    intro: 'Covers Lecture 1, Introduction to Spaceflight: what space is, aeronautics versus astronautics, why we go to space, and the five stages of spaceflight history. New sections are added as new lectures arrive.',
    sections: [
      { ch: 1, name: 'Space and flight', q: [
        { t: 'mc', q: 'A pilot reaches 85 km. Who counts that as space?',
          o: ['The US Air Force and NASA, but not the FAI', 'The FAI, but not the US Air Force', 'Everyone: international law sets the line at 80 km', 'No one: space starts at 250 km, where satellites orbit'], a: 0,
          why: 'The US Air Force and NASA use 80 km; the FAI uses the Kármán line at 100 km. There is no single legal boundary.' },
        { t: 'mc', q: 'Why is the Kármán line a sensible place to draw the boundary?',
          o: ['Around there, the speed a wing needs to stay up reaches orbital speed, so wings stop being useful', 'It is where the air ends completely and the vacuum begins', 'It is the highest altitude any aircraft has reached', 'It is where gravity stops pulling on objects'], a: 0,
          why: 'Air thins gradually and gravity is still strong at 100 km. The line marks where flying on lift gives way to orbiting.' },
        { t: 'tf', q: 'True or false?',
          s: [['Reaching orbit is mainly about speed, not height.', true], ['Satellites stay up because there is no gravity in space.', false], ['An aircraft steers in yaw with its rudder.', true]],
          why: 'A satellite is in free fall the whole time; its sideways speed of about 7.8 km/s keeps it missing the Earth.' },
        { t: 'fill', q: 'Use \\(v=\\sqrt{GM/r}\\), GM = 398,600 km³/s², Earth radius 6,371 km.',
          text: 'Circular orbit speed at 250 km altitude: about {0} km/s.',
          blanks: [{ num: 7.76, tol: 0.1 }],
          why: 'r = 6,621 km; 398,600 / 6,621 ≈ 60.2; √60.2 ≈ 7.76 km/s, about 28,000 km/h.' },
        { t: 'bucket', q: 'Air-breathing engine or rocket engine?',
          buckets: ['Air-breathing', 'Rocket'],
          items: [['Turbojet', 0], ['Ramjet', 0], ['Scramjet', 0], ['Chemical liquid', 1], ['Hall thruster', 1], ['Cold gas', 1]],
          why: 'Air-breathing engines take oxygen from the air; rockets carry everything, so only rockets work in space.' },
        { t: 'match', q: 'Match each control to what it does on an aircraft.',
          pairs: [['Ailerons', 'Roll'], ['Elevator', 'Pitch'], ['Rudder', 'Yaw']],
          extra: ['Thrust'],
          why: 'Spacecraft have no air to push on, so they use thrusters or devices inside the craft instead.' }
      ] },
      { ch: 1, name: 'Why we go', q: [
        { t: 'ms', q: 'Which are among the five advantages of space from the slides? Choose all that apply.',
          o: ['Global view', 'Free fall', 'Cheaper transport between cities', 'Clear view of the sky', 'Abundant resources'], a: [0, 1, 3, 4],
          why: 'The five are global view, clear view of the sky, free fall, abundant resources and the final frontier.' },
        { t: 'mc', q: 'People first studied the sky out of curiosity and out of need. Which is an example of need?',
          o: ['Knowing when to plant and harvest from the seasons', 'Wondering what the stars are made of', 'Taking photos of the Moon', 'Writing novels about trips to space'], a: 0,
          why: 'The sky tells time and seasons: when to plant, when to harvest, when the floods come.' }
      ] },
      { ch: 1, name: 'History', q: [
        { t: 'order', q: 'Put these events in order, earliest first.',
          items: ['Conrad Haas draws a two-stage rocket', 'Jules Verne publishes From the Earth to the Moon', 'Goddard flies the first liquid-propellant rocket', 'Sputnik 1 reaches orbit', 'Apollo 11 lands on the Moon'],
          why: '16th century, 1865, 1926, 1957, 1969.' },
        { t: 'match', q: 'Match each event to its phase.',
          pairs: [['Black-powder rockets used as fireworks', 'Early stage of development'], ['The Brick Moon (1869)', 'Imaginative literati'], ['Oberth\'s The Rocket into Interplanetary Space (1923)', 'Enthusiastic engineers'], ['The A4 developed at Peenemünde', 'Cautious acceptance'], ['Yuri Gagarin orbits the Earth', 'Operational spaceflight']],
          why: 'Phase 4 is when governments, mostly militaries, started paying for rockets; phase 5 starts on 4 October 1957.' },
        { t: 'mc', q: 'The real A4 reached about 1,600 m/s, but the rocket equation gives about 2,300 m/s. Why the difference?',
          o: ['Air drag and gravity losses while it climbed', 'The rocket equation only works in water', 'The A4 burned only half its propellant', 'The exhaust velocity was much higher than expected'], a: 0,
          why: 'The ideal equation ignores gravity and air. Real rockets lose a large share of their Δv to both.' },
        { t: 'fill', q: 'Use \\(\\Delta v = v_e\\ln(m_1/m_2)\\).',
          text: 'A rocket with vₑ = 3,000 m/s and a mass ratio m₁/m₂ of 5 can gain at most about {0} m/s.',
          blanks: [{ num: 4828, tol: 80 }],
          why: 'ln 5 ≈ 1.609, × 3,000 ≈ 4,830 m/s: still far short of the ~9 km/s needed for orbit, which is why rockets use stages.' },
        { t: 'match', q: 'Match each person to a fact from the slides.',
          pairs: [['Hermann Oberth', 'Advised the film Woman in the Moon, which invented the countdown'], ['Sergei Korolev', 'His name was a state secret until he died in 1966'], ['Max Valier', 'The first victim of rocket science, in 1930'], ['Pedro Paulet', 'Developed a liquid rocket motor in 1895']],
          why: 'Oberth, Korolev, Valier and Paulet appear in phases 3 and 4.' },
        { t: 'tf', q: 'True or false?',
          s: [['Sputnik 1 was launched on 4 October 1957.', true], ['The V-2 was built partly with forced labour from concentration camps.', true], ['NewSpace is a phase that came before operational spaceflight.', false]],
          why: 'NewSpace (private companies, reusable rockets, small satellites) is the newest part of phase 5.' }
      ] }
    ]
  }
};

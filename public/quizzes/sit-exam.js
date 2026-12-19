/* Final exam for Satellite Integration Theory. */
window.QUIZ_BANK = {
  subject: 'sit', page: 'sit.html', course: 'Satellite Integration Theory',
  exam: {
    minutes: 35, pass: 60,
    intro: 'Covers Topic 1: the systems-engineering approach and life cycle, spacecraft architecture and the bus subsystems, then budgets, margins and trade-offs. New sections are added as new topics are covered.',
    sections: [
      { ch: 1, name: 'Systems engineering', q: [
        { t: 'ms', q: 'Which of these belong to "the system" in systems engineering?',
          o: ['The spacecraft', 'The ground segment', 'The launcher', 'Operations and people', 'Only what is bolted to the satellite'], a: [0, 1, 2, 3],
          why: 'Flight segment, ground segment, launcher, operations and people. Slide 3.' },
        { t: 'order', q: 'Put the project phases in order.',
          items: ['Concept studies', 'Concept and technology development', 'Preliminary design', 'Final design and fabrication', 'Assembly, integration and test, then launch', 'Operations and sustainment', 'Closeout and disposal'],
          why: 'Pre-A, A, B, C, D, E, F.' },
        { t: 'mc', q: 'A design is already cost-effective. The manager wants lower risk for the same cost. What must give?',
          o: ['Performance', 'Nothing, with better management', 'The number of reviews', 'The stakeholders'], a: 0,
          why: 'The systems engineer\'s dilemma: at constant cost, lower risk means less performance.' },
        { t: 'match', q: 'Match each level on the left of the V to its check on the right.',
          pairs: [['Mission needs', 'Mission validation'], ['System requirements', 'System verification (AIT)'], ['Subsystem requirements', 'Subsystem verification']],
          why: 'Each level on the right checks the level straight across from it.' },
        { t: 'mc', q: 'A satellite meets every written requirement, but its users can\'t do their job with the data. What happened?',
          o: ['It passed verification and failed validation', 'It passed validation and failed verification', 'It failed both', 'It failed its flight readiness review'], a: 0,
          why: 'Built right, but not the right system.' },
        { t: 'mc', q: 'Two teams discover at assembly that their connectors don\'t match. Which document should have prevented it?',
          o: ['The Interface Control Document', 'The mass budget', 'The mission concept review', 'The concept study'], a: 0,
          why: 'The ICD fixes mechanical, electrical, data and thermal definitions. Changes go through configuration control.' },
        { t: 'tf', q: 'True or false?',
          s: [['In concurrent engineering all disciplines design in parallel.', true], ['Functional architecture lists the hardware to buy.', false], ['Recursive means repeating the processes at the next level down.', true], ['Changes get cheaper as the design matures.', false]],
          why: 'Functional architecture says what the system must do. Late changes can cost 500–1000 times more.' }
      ] },
      { ch: 2, name: 'Spacecraft architecture', q: [
        { t: 'match', q: 'Match each subsystem to its function.',
          pairs: [['OBDH', 'Process, store and monitor'], ['TT&C', 'Telemetry, tracking and command'], ['ADCS', 'Determine and control attitude'], ['TCS', 'Keep temperature limits'], ['Mechanisms', 'Deploy, release and point']],
          why: 'Slides 14 and 15.' },
        { t: 'bucket', q: 'Which kind of interface is each one?',
          buckets: ['Power', 'Data', 'Thermal', 'Mechanical'],
          items: [['EPS feeding the radio', 0], ['A command from OBDH to a thruster valve', 1], ['Waste heat going to a radiator', 2], ['A star tracker bolted to a panel', 3], ['Images moving into memory', 1]],
          why: 'The four kinds of line your homework diagram has to show.' },
        { t: 'mc', q: 'A team swaps in a camera with twice the resolution. Which effect is least likely?',
          o: ['The thermal subsystem gets simpler because there is less heat', 'The ADCS must point more steadily', 'More data must be stored and sent', 'The structure must carry more mass'], a: 0,
          why: 'A bigger camera usually brings more mass, power, data, pointing and cost, and more power means more heat.' },
        { t: 'ms', q: 'A LEO imaging mission becomes a GEO communication mission. Which changes make sense?',
          o: ['Contact with the ground station becomes continuous', 'Eclipses become rarer but longer', 'Thrusters replace magnetorquers for unloading the wheels', 'More propellant is needed to reach and hold the slot', 'Atmospheric drag becomes the main problem'], a: [0, 1, 2, 3],
          why: 'There is no meaningful air at 35,786 km, and Earth\'s magnetic field is weak there.' },
        { t: 'mc', q: 'For "return data to the ground", which two subsystems have the main job?',
          o: ['OBDH and TT&C', 'ADCS and propulsion', 'EPS and TCS', 'Structure and mechanisms'], a: 0,
          why: 'OBDH prepares the data and TT&C sends it. EPS and ADCS help with power and pointing. Slide 17.' }
      ] },
      { ch: 3, name: 'Budgets and trade-offs', q: [
        { t: 'fill', q: 'A satellite has a new payload of 20 kg, a modified bus of 50 kg and flown-before units of 20 kg. Use 20%, 10% and 5% contingency, then 20% system margin.', marks: 3,
          text: 'With contingency it is {0} kg. With system margin it is {1} kg.',
          blanks: [{ num: 100, tol: 0.1 }, { num: 120, tol: 0.2 }],
          why: '24 + 55 + 21 = 100 kg, then 100 × 1.20 = 120 kg.' },
        { t: 'fill', q: 'A camera makes 60 Mbit/s for 8 minutes per orbit. The radio sends 120 Mbit/s.',
          text: 'It makes {0} Gbit and needs {1} minutes of contact.',
          blanks: [{ num: 28.8, tol: 0.2 }, { num: 4, tol: 0.05 }],
          why: '60 × 480 s = 28,800 Mbit = 28.8 Gbit. 28,800 / 120 = 240 s = 4 minutes.' },
        { t: 'mc', q: 'Why must the solar array of a low satellite make more power than the average load?',
          o: ['In sunlight it must also recharge the battery for the eclipse', 'Solar cells work only at the poles', 'The load doubles in sunlight', 'Batteries make extra power in eclipse'], a: 0,
          why: 'The array feeds the satellite and refills the battery at the same time, with some loss on the way.' },
        { t: 'tf', q: 'True or false?',
          s: [['New equipment gets more contingency than flown equipment.', true], ['Margins are released as the design matures.', true], ['Redundancy improves reliability for free.', false], ['The satellite must fit the fairing while folded.', true]],
          why: 'Redundancy costs mass, money and testing.' }
      ] }
    ]
  }
};

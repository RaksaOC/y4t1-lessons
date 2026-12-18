/* Final exam for Space Operation and Satellite Regulation. */
window.QUIZ_BANK = {
  subject: 'reg', page: 'reg.html', course: 'Space Operation and Satellite Regulation',
  exam: {
    minutes: 35, pass: 60,
    intro: 'Covers the course foundation and Session 1: how the course works, the space sector from the Sun to satellite businesses, and the birth of space law with the 1967 Outer Space Treaty. New sections are added as new sessions are covered.',
    sections: [
      { ch: 1, name: 'The course', q: [
        { t: 'match', q: 'Match each part of space governance to its road-traffic version.',
          pairs: [['ITU spectrum filing', 'Reserving a highway lane'], ['Space insurance', 'Car insurance'], ['National space licence', 'Driver\'s licence and safety inspection'], ['Debris mitigation', 'Towing away a broken-down car']],
          why: 'The course\'s analogy, from the introduction and Session 1 slide 12.' },
        { t: 'ms', q: 'Which are pillars of the capstone pitch?',
          o: ['A real market and customer', 'A realistic budget', 'National licences and ITU permits', 'An end-of-life debris plan', 'A working hardware prototype'], a: [0, 1, 2, 3],
          why: 'The course has no hardware labs. The pitch is about business, permits and sustainability.' }
      ] },
      { ch: 2, name: 'The space sector', q: [
        { t: 'fill', q: 'GM = 398,600 km³/s², Earth radius 6,371 km, c = 299,792 km/s.',
          text: 'A satellite 35,786 km up takes {0} hours per lap. A signal straight up to it and back takes about {1} ms.',
          blanks: [{ num: 23.93, tol: .05 }, { num: 239, tol: 3 }],
          why: 'r = 42,157 km: T = 2π√(r³/GM) = 86,150 s = 23.93 h, one turn of the Earth. 2 × 35,786 / 299,792 = 0.239 s.' },
        { t: 'mc', q: 'A Cambodian startup wants high-resolution photos of rice fields every few days. Which orbit should its satellites use?',
          o: ['LEO: close to the ground, so the images are sharp', 'GEO: it stays over Cambodia all the time', 'MEO: the navigation orbit', 'Beyond GEO, to see the whole planet at once'], a: 0,
          why: 'Lower orbits give sharper photos. GEO is 35,786 km away, far too distant for field-level detail.' },
        { t: 'tf', q: 'True or false?',
          s: [['Earth\'s magnetosphere blocks much of the Sun\'s harmful radiation.', true], ['Venus is cooler than Earth because of its thick clouds.', false], ['Gravity assists let spacecraft borrow speed from planets like Jupiter.', true], ['Most of the space economy\'s value is upstream, in building rockets.', false]],
          why: 'Venus is about 465°C under its CO₂. Most value is downstream, in data services.' },
        { t: 'mc', q: 'Starlink flies at about 550 km and sees only about 4% of the Earth at once. What follows?',
          o: ['Global coverage needs thousands of satellites', 'Each satellite covers a whole continent', 'Its signals take about a quarter of a second to arrive', 'It must hover over one country'], a: 0,
          why: 'Low orbits trade coverage for sharpness and speed. The quarter-second delay is GEO\'s.' }
      ] },
      { ch: 3, name: 'Space law and the 1967 treaty', q: [
        { t: 'order', q: 'Put these events in order.',
          items: ['The V-2 crosses the Kármán line', 'Sputnik 1', 'Starfish Prime damages satellites', 'The Outer Space Treaty enters into force', 'The Bogotá Declaration'],
          why: '1944, 1957, 1962, 1967, 1976.' },
        { t: 'mc', q: 'Why did the US and the USSR, rivals on almost everything, sign the treaty?',
          o: ['Each wanted to stop the other from orbiting nuclear weapons or claiming the Moon first', 'The UN forced them to sign', 'They had already agreed to share a Moon base', 'Neither planned to send people to space'], a: 0,
          why: 'Mutual fear made limits attractive, and developing countries pushed for open access.' },
        { t: 'match', q: 'Match each case to the article that decides it.',
          pairs: [['A satellite flies over Cambodia without asking', 'Article I'], ['A company claims a lunar crater', 'Article II'], ['A warhead is parked in orbit', 'Article IV'], ['A university launches a CubeSat', 'Article VI'], ['A rocket stage hits a farm abroad', 'Article VII']],
          why: 'Free use, non-appropriation, peaceful use, national responsibility, liability.' },
        { t: 'mc', q: 'A private company\'s satellite causes damage abroad. Who answers internationally?',
          o: ['Its government, under Articles VI and VII, which then holds the company to account through its licence', 'Only the company, since it is private', 'The UN, through UNOOSA', 'No one, since the treaty only covers states'], a: 0,
          why: 'Article VI makes states responsible for non-governmental activities, and VII makes the launching state liable.' },
        { t: 'tf', q: 'True or false?',
          s: [['COPUOS became a permanent committee in 1959.', true], ['The OST has 17 articles.', true], ['Under Article VIII, a satellite that crashes abroad belongs to the country it lands in.', false], ['Article IX requires due regard and avoiding harmful contamination of other worlds.', true]],
          why: 'Ownership and control stay with the state of registry wherever the object ends up.' },
        { t: 'mc', q: 'The Soviet FOBS sent a warhead into low orbit and brought it down before one full lap. Why was it argued to be legal?',
          o: ['Article IV bans WMDs "in orbit", and the warhead never completed an orbit', 'Article IV only applies to the Moon', 'The USSR had not signed the treaty', 'Article VI allows military tests if the government supervises them'], a: 0,
          why: 'A case of following the letter while defeating the purpose. It shows why treaty wording matters.' },
        { t: 'ms', q: 'Which statements about university CubeSats are correct?',
          o: ['A 1 kg CubeSat is treated like a big telecom satellite under the treaty', 'Launch providers ask for national radio and launch permits', 'If it jams radio signals, the home government answers for it', 'CubeSats under 10 kg need no government approval', 'Universities register CubeSats with the UN themselves, bypassing their government'], a: [0, 1, 2],
          why: 'Session 1 slide 26. Size changes nothing, and registration goes through the state.' },
        { t: 'mc', q: 'Mega-constellations fill the best LEO shells first. Which article does that strain most?',
          o: ['Article I: equitable access and benefit for all countries', 'Article V: rescue of astronauts', 'Article VIII: ownership of fallen parts', 'Article XI: reporting to the UN'], a: 0,
          why: 'First-come access lets early operators occupy prime shells, which developing countries see as unfair to latecomers.' }
      ] }
    ]
  }
};

/* Chapter quizzes for Introduction to Aerospace Engineering. */
window.QUIZ_BANK = {
  subject: 'aero', page: 'aero.html',
  chapters: {
    1: [
      { t: 'mc', q: 'Where does the FAI say space begins?',
        o: ['At the Kármán line, 100 km above mean sea level', 'At 80 km, where US Air Force pilots earn astronaut wings', 'At about 12 km, the top of the troposphere where airliners fly', 'There is no boundary: the atmosphere goes on forever'], a: 0,
        why: 'The FAI uses the Kármán line at 100 km. The US Air Force and NASA use 80 km, and there is no single legal boundary.' },
      { t: 'tf', q: 'True or false?',
        s: [['Space is a perfect vacuum with no particles at all.', false], ['There is no single legal boundary between the atmosphere and space.', true], ['The X-15 rocket plane flew above 100 km in 1963.', true]],
        why: 'Space is a near-perfect vacuum: a very low density of particles, not none. Joe Walker flew the X-15 to 108 km in 1963.' },
      { t: 'mc', q: 'In \\(L = \\tfrac12\\rho V^2 S C_L\\), the air density ρ falls as a plane climbs. To keep the same lift, what must happen?',
        o: ['It must fly faster, because lift grows with the square of the speed', 'Nothing: lift does not depend on the air', 'It must fly slower, so the thin air has time to push on the wing', 'It must carry more fuel, because lift depends on the engine'], a: 0,
        why: 'Less ρ must be made up by more V². High enough, the speed needed reaches orbital speed, and the wing becomes useless.' },
      { t: 'fill', q: 'Use \\(v=\\sqrt{GM/r}\\), GM = 398,600 km³/s², Earth radius 6,371 km.',
        text: 'A circular orbit 400 km up needs a speed of about {0} km/s.',
        blanks: [{ num: 7.67, tol: 0.1 }],
        why: 'r = 6,371 + 400 = 6,771 km. 398,600 / 6,771 ≈ 58.9, and √58.9 ≈ 7.67 km/s, about 27,600 km/h.' },
      { t: 'bucket', q: 'Aeronautics or astronautics?',
        buckets: ['Aeronautics', 'Astronautics'],
        items: [['Aerodynamics is the main physics', 0], ['Orbital mechanics is the main physics', 1], ['Repaired between flights', 0], ['Rarely repaired, so built with backups', 1], ['Steers with ailerons, elevator and rudder', 0], ['Stays up by free fall with an initial velocity', 1]],
        why: 'Aircraft push on the air and can be inspected after every flight. Spacecraft fall around the Earth, steer with thrusters, and can rarely be reached for repair.' },
      { t: 'ms', q: 'Which of these are rocket engines, which carry all their own propellant? Choose all that apply.',
        o: ['Hall thruster', 'Scramjet', 'Cold gas thruster', 'Turbojet', 'Nuclear thermal'], a: [0, 2, 4],
        why: 'Turbojets, ramjets and scramjets breathe air, so they stop working where the air runs out. Cold gas, chemical, electric (Hall) and nuclear thermal engines are rockets.' },
      { t: 'match', q: 'Match each advantage of space to an example.',
        pairs: [['Global view', 'A weather satellite watching a whole typhoon'], ['Clear view of the sky', 'Hubble photographing distant galaxies'], ['Free fall', 'Experiments in microgravity on the ISS'], ['Abundant resources', 'Metals and ice on asteroids']],
        why: 'The fifth advantage is the final frontier: exploration itself.' },
      { t: 'order', q: 'Put the five phases of spaceflight history in order.',
        items: ['Early stage of development', 'Imaginative literati', 'Enthusiastic engineers', 'Cautious acceptance', 'Operational spaceflight'],
        why: 'Until 1900, 1865–1927, 1895–1935, 1935–1957, and since 4 October 1957. The phases overlap.' },
      { t: 'fill', q: 'The A4 (V-2): m₁ = 12.8 t, m₂ = 4.0 t, vₑ = 2,000 m/s. Use \\(\\Delta v = v_e\\ln(m_1/m_2)\\).',
        text: 'The ideal Δv is about {0} m/s.',
        blanks: [{ num: 2326, tol: 60 }],
        why: '12.8 / 4.0 = 3.2, ln 3.2 ≈ 1.163, × 2,000 ≈ 2,300 m/s. The real A4 reached about 1,600 m/s because of drag and gravity losses.' },
      { t: 'match', q: 'Match each pioneer to what they are known for.',
        pairs: [['Robert Goddard', 'First liquid-propellant rocket, 1926'], ['Konstantin Tsiolkovsky', 'The rocket equation and staging, 1903'], ['Sergei Korolev', 'The R-7 and Sputnik 1'], ['Wernher von Braun', 'The V-2 and the Saturn V']],
        extra: ['The first artificial satellite story, 1869'],
        why: 'The extra one is Edward Everett Hale\'s The Brick Moon, a writer of the literati phase.' }
    ]
  }
};

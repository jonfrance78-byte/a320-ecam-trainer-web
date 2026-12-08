/* A320 ECAM Trainer: failure catalogue and drills.
 *
 * The menu follows the owner's list of categories. A drill runs on the flight
 * deck itself: the failure lights MASTER WARN or MASTER CAUT, shows its ECAM
 * procedure on the E/WD and its page on the SD, and lights FAULT on the
 * overhead. The trainee works the procedure on the real panels.
 *
 * Procedures follow the structure of the A320 ECAM but are simplified for
 * training. They are not a substitute for the FCOM, QRH or operator procedures.
 *
 * Step kinds:
 *   master  press the lit MASTER WARN or MASTER CAUT
 *   act     an ECAM action line, done by setting panel controls
 *           (ctls: [[panel, control name, nth]...], sel: the selection legend lit, e.g. OFF;
 *           press: a momentary control to press, e.g. RAT MAN ON; reset: OFF THEN ON;
 *           move: a lever moved out of its detent; top: shown above the failure's title)
 *   note    an ECAM line that needs no action
 *   task    a lesson task (want: { sd: page } or { panel: id } or { ctl, sel })
 *   quiz    a knowledge check (the correct answer first; options are shuffled)
 */
(function () {
  'use strict';

  // ctls: the panel controls that make up the action (all set for it to count). press: a
  // momentary control that only has to be pressed.
  function A(item, val, ctls, o) { return Object.assign({ k: 'act', item: item, val: val, ctls: Array.isArray(ctls[0]) ? ctls : [ctls], sel: true }, o || {}); }
  function N(text, c, o) { return Object.assign({ k: 'note', text: text, c: c || 'c' }, o || {}); }
  // A following ECAM alert title on the E/WD (system word underlined), e.g. HYD PTU FAULT.
  function TITLE(word, rest, c) { return N(word + ' ' + rest, c || 'a', { word: word }); }
  var AP_OFF = [{ parts: [{ s: 'AUTO FLT', u: true, c: 'r' }, { s: ' AP OFF', c: 'r' }] }];
  function T(text, want, info) { return { k: 'task', text: text, want: want, info: info }; }
  function Q(q, correct, wrong, explain) { return { k: 'quiz', q: q, options: [correct].concat(wrong), explain: explain }; }
  var MASTER = { k: 'master' };
  // A card the trainee reads before going on (sections: [[heading, [lines]]]).
  function CARD(title, sections) { return { k: 'card', title: title, sections: sections }; }
  // Confirm the failure, then ANC: in every abnormal drill, after MASTER WARN or CAUT
  // (owner's rule, 0.7.74). The PF asks the PM to confirm the failure, then flies ANC.
  // pm: what the PM reads out. o.apLost: both autopilots lost; o.land: 'r' or 'a' for a red
  // or amber LAND ASAP; o.care: MANEUVER WITH CARE. The AP-lost, red LAND ASAP lines are the
  // owner's text (HYD G+B, G+Y); the others are our own wording, approved by the owner (0.7.74).
  function ANC(pm, o) {
    o = o || { apLost: true, land: 'r' };
    return CARD('Confirm the failure, then ANC', [
      ['Confirm', ['PF: "Confirm the failure."', 'PM reads the E/WD and says what it shows: "' + pm + '"']],
      ['Aviate', (o.apLost ? ['PF flies the aircraft by hand: both autopilots are lost.', 'Below MSA, keep terrain separation in mind.', 'RVSM airspace cannot be continued.'] :
        ['PF keeps flying the aircraft and controls the flight path.']).concat(o.care && !o.apLost ? ['Maneuver with care: the flight control protections are lost.'] : [])],
      ['Navigate', o.land === 'r' ? ['On a Tango route, start turning towards land.', 'Navigate towards several likely airports.'] :
        o.land === 'a' ? ['Consider the nearest suitable airports.'] : ['Continue on the cleared route.']],
      ['Communicate', o.land === 'r' ? ['Red LAND ASAP is a MAYDAY situation: tell ATC.'] :
        o.land === 'a' ? ['Amber LAND ASAP: consider a PAN call to ATC.'] : ['Tell ATC if the failure affects the flight.']]
    ]);
  }
  // Every abnormal drill (level 2 or 3) gets the card straight after MASTER, built from its
  // own data, unless it has its own card (HYD G+B and G+Y, owner's wording for the PM).
  function addAnc(d) {
    if (d.level < 2 || d.steps.some(function (s) { return s.k === 'card'; })) return;
    var m = d.steps.findIndex(function (s) { return s.k === 'master'; }), land = (d.memo || []).filter(function (x) { return x.t === 'LAND ASAP'; })[0];
    d.steps.splice(m + 1, 0, ANC(d.title, { apLost: JSON.stringify(d.pre || []).indexOf('AP OFF') >= 0, land: land && land.c,
      care: d.steps.some(function (s) { return s.k === 'note' && s.text === 'MANEUVER WITH CARE'; }) }));
  }

  // HYD overhead panel controls
  var RAT = ['HYD', 'RAT MAN ON', 1];
  var G_PUMP = ['HYD', 'ENG 1\nPUMP', 1], B_PUMP = ['HYD', 'ELEC\nPUMP', 1], PTU = ['HYD', 'PTU', 1], Y_PUMP = ['HYD', 'ENG 2\nPUMP', 1], Y_ELEC = ['HYD', 'ELEC\nPUMP', 2];
  function ptuOff(s) { s.hyd.ptu = 'off'; s.hyd.ptuActive = false; }
  // AUTO FLT controls: the FACs (overhead FLT CTL panels), the thrust levers, GPWS TERR
  var FAC1 = ['FLTCTL1', 'FAC 1', 1], FAC2 = ['FLTCTL2', 'FAC 2', 1], THR1 = ['THR', 'Thrust lever 1', 1], THR2 = ['THR', 'Thrust lever 2', 1], GPWS_TERR = ['GPWS', 'TERR', 1];
  var AUDIO_SW = ['AUDIOSW', 'AUDIO SWITCHING', 1], GPWS_SYS = ['GPWS', 'SYS', 1];
  var GEN1 = ['ELEC', 'GEN 1', 1], GEN2 = ['ELEC', 'GEN 2', 1], BUS_TIE = ['ELEC', 'BUS\nTIE', 1], ENG_MODE = ['ENGPED', 'MODE', 1];
  var APU_MASTER = ['LOWER', 'MASTER SW', 1], APU_START = ['LOWER', 'START', 1], BLOWER = ['VENT', 'BLOWER', 1], EXTRACT = ['VENT', 'EXTRACT', 1];
  var FCU_ALT = ['FCU', 'ALT knob', 1], SPD_BRK = ['SPDBRK', 'SPEED BRAKE', 1], MASK_MAN = ['OXY', 'MASK\nMAN ON', 1];
  var PRESS_MODE = ['CABPRESS', 'MODE SEL', 1], ASKID = ['AUTOBRK', 'A/SKID & N/W STRG', 1], PARK_BRK = ['PARKBRK', 'PARKING BRK', 1];
  var ELAC1 = ['FLTCTL1', 'ELAC 1', 1], SEC1 = ['FLTCTL1', 'SEC 1', 1], ELAC2 = ['FLTCTL2', 'ELAC 2', 1], SEC2 = ['FLTCTL2', 'SEC 2', 1], SEC3 = ['FLTCTL2', 'SEC 3', 1];
  // A computer's reset lines: -X....OFF THEN ON, .IF UNSUCCESSFUL :, -X....OFF (the reset fails in the drill).
  function RESET_OFF(name, ctl, side, offWhy) {
    var hint = 'Overhead FLT CTL panel (' + side + ' side): ' + name + ' OFF, then ON again.';
    return [A(name, 'OFF THEN ON', ctl, { reset: true, sel: false, hint: hint, why: 'Reset tried: the FAULT light stays on.' }),
      N('.IF UNSUCCESSFUL :', 'w'),
      A(name, 'OFF', ctl, { clears: true, hint: 'Overhead FLT CTL panel (' + side + ' side): ' + name + ' OFF.', why: offWhy })];
  }
  var ALTN_LAW = [{ parts: [{ s: 'F/CTL', u: true, c: 'a' }, { s: ' ALTN LAW', c: 'a' }] }, { text: '     (PROT LOST)', cls: 'a' }];
  function ATHR_OFF(why) {
    return [Object.assign(TITLE('AUTO FLT', 'A/THR OFF'), { top: true }),
      A('THR LEVERS', 'MOVE', [THR1, THR2], { move: true, top: true, hint: 'Pedestal, thrust levers: move them out of the CL detent to the thrust needed.', why: why })];
  }

  var HYD_LEARN = [
    'Three independent systems at 3000 psi. Green: engine 1 pump and the PTU. Blue: an electric pump and the RAT. Yellow: engine 2 pump, an electric pump and a hand pump (cargo doors).',
    'The PTU links green and yellow. It runs on its own when their pressures differ by more than 500 psi, and transfers power, never fluid.',
    'Flight controls: ailerons G+B, left elevator B+G, right elevator Y+B, rudder G+B+Y, THS G+Y, slats G+B, flaps G+Y. Spoilers 1 and 5 green, 2 and 4 yellow, 3 blue.',
    'Green also drives the landing gear, normal brakes and reverser 1. Yellow drives the alternate brakes (with the accumulator) and reverser 2.'
  ];

  var DRILLS = {
    'hyd-overview': {
      title: 'HYD SYSTEM OVERVIEW', level: 1, sd: null, phase: 'Cruise · FL350',
      brief: 'A guided look at the hydraulic system: where its controls and indications are, and what each system powers. Nothing fails.',
      learn: HYD_LEARN,
      steps: [
        T('Press HYD on the ECAM control panel to show the hydraulic page.', { sd: 'HYD' },
          'The HYD page shows the three systems with their pressure, pumps, fire shut-off valves (green and yellow), the PTU and the reservoir levels at the bottom.'),
        Q('Which system can be pressurised by the RAT?', 'Blue', ['Green', 'Yellow', 'Green and yellow'],
          'The RAT drives a pump on the blue system only. It deploys automatically when AC BUS 1 and 2 are lost above 100 kt, or with RAT MAN ON.'),
        T('Open the overhead HYD panel.', { panel: 'HYD' },
          'Top row of the panel, from left: green ENG 1 PUMP, RAT MAN ON, blue ELEC PUMP, PTU, yellow ENG 2 PUMP and the yellow ELEC PUMP.'),
        T('Switch the yellow ELEC PUMP ON.', { ctl: Y_ELEC, sel: true },
          'The yellow electric pump is normally off. It is used on the ground (with the engines stopped) and in some failures. It also runs automatically when a cargo door is operated.'),
        T('Switch the yellow ELEC PUMP back off.', { ctl: Y_ELEC, sel: false }, 'Back to the normal cruise configuration.'),
        Q('When does the PTU run on its own?', 'When the green and yellow pressures differ by more than 500 psi', ['Whenever an engine is stopped', 'Only when selected ON by the crew', 'When the blue system is lost'],
          'The PTU is in AUTO in normal operation. On the ground it is inhibited during the first engine start and while the cargo doors are operated.'),
        Q('Which system drives the A320 normal brakes?', 'Green', ['Yellow', 'Blue', 'Blue and yellow'],
          'Normal braking is green. Alternate braking is yellow, with the brake accumulator as a back-up.'),
        Q('Which surfaces have only one hydraulic system?', 'The spoilers', ['The ailerons', 'The elevators', 'The rudder'],
          'Each spoiler pair has one system: 1 and 5 green, 2 and 4 yellow, 3 blue. Ailerons and elevators have two systems each, the rudder three.')
      ]
    },

    // HYD G RSVR LO LVL, HYD B ELEC PUMP LO PR and HYD Y ENG 2 PUMP LO PR: E/WD, SD pages and
    // STATUS checked against ReadECAM's slides (displays only; questions and notes are our own). 0.7.85.
    'hyd-g-rsvr': {
      title: 'HYD G RSVR LO LVL', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL370',
      brief: 'Cruise at FL370. The green reservoir level drops quickly: a leak. Green pressure follows.',
      learn: HYD_LEARN.concat(['With green lost: normal brakes and autobrake, gear retraction and normal extension, spoilers 1 and 5 and reverser 1 are lost. The gear is gravity extended.']),
      setup: function (s) { var g = s.hyd.G; g.rsvr = 'lo'; g.qty = 0.05; g.leak = true; g.p = 0; },
      lights: [G_PUMP, PTU],
      memo: [{ t: '*WHEEL', c: 'a' }, { t: '*F/CTL', c: 'a' }],
      steps: [
        MASTER,
        A('PTU', 'OFF', PTU, { clears: true, fx: ptuOff,
          why: 'With the green fluid gone, the PTU would run unloaded and overheat, and could take power from yellow.' }),
        Q('Why is the PTU switched off first?', 'It would run against an empty green system and overheat', ['It transfers fluid from yellow into the leak', 'It is needed to power the RAT', 'It only works on the ground'],
          'The PTU transfers power, not fluid. With no green fluid it runs unloaded and overheats.'),
        A('GREEN ENG 1 PUMP', 'OFF', G_PUMP, { clears: true, fx: function (s) { s.hyd.G.pump = 'off'; }, why: 'Stops the pump running dry.' }),
        N('G ENG 1 PUMP LO PR', 'a'),
        N('G SYS LO PR', 'a'),
        Q('Green is now lost. Which wheel braking is still available?', 'Alternate braking (yellow), without autobrake', ['Normal braking with autobrake', 'Normal braking without autobrake', 'No wheel braking'],
          'Normal brakes and autobrake are green, so they are lost (NORM BRK and AUTO BRK on INOP SYS). The alternate brakes are yellow: the STATUS shows ALTN BRK ONLY.')
      ],
      seq: [
        { lines: [], memo: [{ t: '*WHEEL', c: 'a' }, { t: '*F/CTL', c: 'a' }], sd: 'WHEEL',
          text: 'Secondary failure *WHEEL: the SD shows the WHEEL page. Check what is left for stopping.', note: 'ECAM shows the WHEEL page for the secondary failure.',
          q: Q('On the WHEEL page, which ground spoilers are lost with green?', 'Spoilers 1 and 5', ['Spoilers 2 and 4', 'Spoiler 3', 'All of them'],
            'Spoilers 1 and 5 are green. The others still extend on landing, so the ground spoiler function is reduced, not lost.') },
        { lines: [], memo: [{ t: '*F/CTL', c: 'a' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: the SD shows the F/CTL page. Check what is left to fly the aircraft.', note: 'ECAM shows the F/CTL page for the secondary failure.',
          q: Q('Which flight control law applies with green lost?', 'Normal law', ['Alternate law', 'Direct law', 'Mechanical backup'],
            'Each surface still has blue or yellow, so the protections stay. Only a dual hydraulic failure costs normal law.') },
        { lines: [], memo: [], sd: 'STS',
          sts: { left: [['-L/G.........GRVTY EXTN', 'c'], ['LDG DIST PROC......APPLY', 'c'], ['ALTN Y BRK WITH A/SKID', 'g'], ['SLATS/FLAPS SLOW', 'g'], ['CAT 3 SINGLE ONLY', 'g']],
            inop: ['G HYD', 'SPLR 1+5', 'CAT 3 DUAL', 'NORM BRK', 'AUTO BRK', 'L/G RETRACT', 'REVERSER 1', 'G ENG 1 PUMP', 'YAW DAMPER 1'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failures reviewed. STATUS is shown.',
          q: Q('With green lost, how is the landing gear extended?', 'Gravity extension, using the handcrank', ['Normal extension, powered by yellow', 'Normal extension, powered by blue', 'It cannot be extended'],
            'The gear uses green only, and it cannot be raised again once down, so plan the extension late: fuel burn rises sharply with the gear out.') }
      ]
    },

    'hyd-b-lopr': {
      title: 'HYD B ELEC PUMP LO PR', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL350',
      brief: 'Cruise at FL350. The blue electric pump fails and blue pressure is lost. Green and yellow are normal.',
      learn: HYD_LEARN.concat(['Blue powers one aileron and one elevator actuator each side, spoiler 3, the slats (with green) and the emergency generator when the RAT is out.']),
      setup: function (s) { s.hyd.B.fail = true; s.hyd.B.p = 0; },
      lights: [B_PUMP],
      memo: [{ t: '*F/CTL', c: 'a' }],
      steps: [
        MASTER,
        A('BLUE ELEC PUMP', 'OFF', B_PUMP, { clears: true, fx: function (s) { s.hyd.B.pump = 'off'; }, why: 'Switching off a pump that has lost pressure protects it and confirms the failure.' }),
        N('B SYS LO PR', 'a'),
        Q('Can the PTU help the blue system?', 'No: it only links green and yellow', ['Yes, automatically', 'Yes, when selected ON', 'Only on the ground'],
          'The PTU sits between green and yellow. Blue has its own electric pump and the RAT.'),
        Q('With blue lost, how do the slats move?', 'Slowly, on green only', ['Normally', 'Not at all', 'Slowly, on yellow'],
          'Slats are powered by green and blue. With blue lost they still work on green, but slowly: SLATS SLOW on the STATUS.')
      ],
      seq: [
        { lines: [], memo: [{ t: '*F/CTL', c: 'a' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: the SD shows the F/CTL page. Check what is left to fly the aircraft.', note: 'ECAM shows the F/CTL page for the secondary failure.',
          q: Q('Which spoiler is lost with the blue system?', 'Spoiler 3 on each wing', ['Spoilers 1 and 5', 'Spoilers 2 and 4', 'All spoilers'],
            'Spoiler 3 is blue. 1 and 5 are green, 2 and 4 yellow.') },
        { lines: [], memo: [], sd: 'STS',
          sts: { left: [['LDG DIST PROC......APPLY', 'c'], ['SLATS SLOW', 'g'], ['CAT 3 SINGLE ONLY', 'g']], inop: ['B HYD', 'SPLR 3', 'CAT 3 DUAL', 'B ELEC PUMP'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failure reviewed. STATUS is shown.',
          q: Q('Why does the STATUS ask for the landing distance procedure?', 'Spoiler 3 is lost, so the ground spoilers are less effective', ['The normal brakes are lost', 'Both reversers are lost', 'The flaps cannot extend'],
            'The brakes and reversers are unaffected, but one ground spoiler pair less means a longer landing roll.') }
      ]
    },

    'hyd-y-pump': {
      title: 'HYD Y ENG 2 PUMP LO PR', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL360',
      brief: 'Cruise at FL360. The yellow engine-driven pump loses pressure. The PTU takes over and keeps yellow pressurised from green.',
      learn: HYD_LEARN,
      setup: function (s) { s.hyd.Y.fail = true; s.hyd.ptuActive = true; },
      lights: [Y_PUMP],
      memo: [{ t: 'HYD PTU', c: 'g' }],
      steps: [
        MASTER,
        A('YELLOW ENG 2 PUMP', 'OFF', Y_PUMP, { clears: true, fx: function (s) { s.hyd.Y.pump = 'off'; }, why: 'Protects the failed pump. The PTU keeps the yellow system pressurised.' }),
        Q('What keeps the yellow system pressurised now?', 'The PTU, powered by green', ['The RAT', 'The blue electric pump', 'Nothing: yellow is lost'],
          'With more than 500 psi difference between green and yellow, the PTU runs and the SD shows its arrows. The yellow electric pump is also available.')
      ],
      sts: { left: [], inop: ['Y ENG 2 PUMP'] },
      statusQ: Q('If the PTU now failed as well, what could still pressurise yellow?', 'The yellow electric pump', ['The RAT', 'The blue electric pump', 'The green engine pump'],
        'The yellow electric pump (overhead, normally off) can be switched ON. The RAT is blue only.')
    },

    // HYD B+Y: the ECAM display sequence (E/WD, SD pages, STATUS) laid out from ReadECAM's
    // B+Y slides, which the owner has permission to use as a reference (displays only;
    // questions, notes and explanations are our own). 0.7.84.
    'hyd-by': {
      title: 'HYD B+Y SYS LO PR', sysWord: 'HYD', level: 3, sd: 'HYD', phase: 'Cruise · FL350',
      brief: 'In cruise. The blue reservoir empties (a leak), then the yellow system loses its fluid too. Blue and yellow pressure fall; only green remains, and the autopilot disconnects.',
      learn: HYD_LEARN.concat([
        'Of the three dual hydraulic failures, B+Y is the least demanding: the flight controls stay in normal law, and the slats, flaps and normal brakes (green) remain, though slowly.',
        'Lost with B+Y: both autopilots, the right elevator, spoilers 2, 3 and 4 (so no speed brakes, and a longer landing distance), nose wheel steering, reverser 2, yaw damper 2 and the emergency generator (the RAT drives blue).',
        'The gear is still lowered by gravity if the hydraulics are not recovered, to spare green, the only system left.']),
      pre: AP_OFF,
      memo: [{ t: 'LAND ASAP', c: 'r' }, { t: '*F/CTL', c: 'a' }],
      setup: function (s) { var b = s.hyd.B, y = s.hyd.Y; b.rsvr = y.rsvr = 'lo'; b.qty = y.qty = 0.05; b.leak = y.leak = true; b.p = y.p = 0; },
      lights: [B_PUMP, Y_PUMP, PTU],
      steps: [
        MASTER,
        A('BLUE ELEC PUMP', 'OFF', B_PUMP, { clears: true, fx: function (s) { s.hyd.B.pump = 'off'; }, why: 'Blue has lost its fluid: switching its pump off stops it running dry.' }),
        A('YELLOW ENG 2 PUMP', 'OFF', Y_PUMP, { clears: true, fx: function (s) { s.hyd.Y.pump = 'off'; }, why: 'The same for yellow: its engine pump would otherwise run with no fluid.' }),
        Q('Which flight control law applies with blue and yellow lost?', 'Normal law: the protections remain',
          ['Alternate law, protections lost', 'Direct law', 'Mechanical backup'],
          'B+Y is the one dual hydraulic failure that keeps normal law: green still powers enough of the flight controls for the computers to keep their protections. Fly with care all the same: the right elevator and three spoilers on each wing are gone.'),
        N('MAX SPEED.......320/.77'),
        N('MANEUVER WITH CARE'),
        N('HYD PTU FAULT', 'a', { word: 'HYD' }),
        N('-PTU......................OFF')
      ],
      seq: [
        { lines: [N('HYD PTU FAULT', 'a', { word: 'HYD', boxed: true }), N('-PTU......................OFF')], memo: [{ t: 'LAND ASAP', c: 'r' }, { t: '*F/CTL', c: 'a' }],
          sd: 'HYD', text: 'HYD PTU FAULT is now shown.', note: 'HYD B+Y cleared. The next alert is HYD PTU FAULT.',
          task: T('HYD PTU FAULT: PTU OFF (overhead HYD panel).', { ctl: PTU, sel: true }, 'PTU OFF: the PTU links green and yellow; with yellow empty it could only overheat, and green is now the one system to protect.'),
          q: Q('Why does HYD PTU FAULT follow, and what does PTU OFF protect?', 'Yellow has no fluid, so the PTU cannot work properly; switching it off protects green, the only system left',
            ['The PTU needs blue to run', 'It restores yellow pressure', 'It powers the RAT'],
            'The PTU only transfers power between green and yellow. With yellow empty it can do nothing useful and could overheat, putting green at risk.') },
        { lines: [], memo: [{ t: 'LAND ASAP', c: 'r' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: the SD shows the F/CTL page. Check what is left to fly the aircraft.', note: 'ECAM shows the F/CTL page for the secondary failure.',
          q: Q('From the F/CTL page, what is lost for roll and pitch?', 'Spoilers 2, 3 and 4 and the right elevator; the ailerons, left elevator, stabilizer and rudder remain on green',
            ['Both ailerons and both elevators', 'The stabilizer and the rudder', 'Nothing: all surfaces have green'],
            'Each spoiler pair has one system: 2 and 4 are yellow and 3 is blue, so only 1 and 5 (green) are left. The right elevator is yellow and blue. Everything with a green actuator still works.') },
        { lines: [], memo: [{ t: 'LAND ASAP', c: 'r' }], sd: 'STS',
          sts: { left: [['MAX SPEED........320/.77', 'c'], ['MANEUVER WITH CARE', 'c'], ['SPD BRK.......DO NOT USE', 'c'], ['', 'c'],
            ['.IF HYD NOT RECOVERED:', 'w'], [' -L/G.........GRVTY EXTN', 'c'], ['LDG DIST PROC......APPLY', 'c'], ['', 'c'], ['SLATS/FLAPS SLOW', 'g']],
            inop: [['B+Y HYD', 'r'], 'R ELEV', 'SPLR 2+3+4', 'SPD BRK', 'AP 1+2', 'CAT 2', 'N/W STRG', 'REVERSER 2', 'CARGO DOOR', 'EMER GEN', 'Y ENG 2 PUMP', 'B ELEC PUMP', 'YAW DAMPER 2'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failure reviewed. STATUS is shown.',
          q: Q('Green still works. Why does STATUS ask for the gear to be lowered by gravity?', 'To spare green, the only hydraulic system left: the gear takes a lot from it',
            ['Because the gear is powered by yellow', 'Because normal extension needs blue', 'To keep normal law'],
            'Gear extension puts a large demand on a hydraulic system. With green the last one left, gravity extension keeps it for the flight controls and brakes. Expect no nose wheel steering after landing, and a longer landing distance without spoilers 2, 3 and 4.') }
      ]
    },

    // HYD G+B and G+Y follow the FCOM procedures the owner supplied (PRO-ABN-HYD).
    'hyd-gb': {
      title: 'HYD G+B SYS LO PR', sysWord: 'HYD', level: 3, sd: 'HYD', phase: 'Cruise · FL350',
      brief: 'In cruise. The green reservoir empties (a leak) and the blue electric pump fails. Green and blue pressure fall below 1450 PSI; only yellow remains.',
      learn: HYD_LEARN.concat([
        'The alert triggers when green and blue are both at or below 1450 PSI, and resets at 1750 PSI.',
        'With G+B lost: alternate law (protections lost), both ailerons, the left elevator, spoilers 1, 3 and 5 and the slats are lost; flaps are slow, the gear is gravity extended and only yellow (alternate) braking remains.',
        'Green lost by low level may also bring a separate HYD PTU FAULT alert asking for the PTU off.']),
      pre: AP_OFF,
      memo: [{ t: 'LAND ASAP', c: 'r' }, { t: '*WHEEL', c: 'a' }, { t: '*F/CTL', c: 'a' }],
      setup: function (s) { var g = s.hyd.G; g.rsvr = 'lo'; g.qty = 0.05; g.leak = true; g.p = 0; s.hyd.B.fail = true; s.hyd.B.p = 0; s.fctl.law = 'ALTN'; },
      lights: [G_PUMP, B_PUMP, PTU],
      steps: [
        MASTER,
        ANC('AP OFF, dual hydraulic failure: green and blue.'),
        A('RAT', 'MAN ON', [RAT], { press: true, hint: 'RAT MAN ON is guarded: lift the guard, then press it.',
          fx: function (s) { s.elec.rat = true; },
          why: 'With the blue electric pump lost, the RAT is the other way to pressurise blue. Keep at least 140 kt with the RAT out.' }),
        A('GREEN ENG 1 PUMP', 'OFF', [G_PUMP], { clears: true, fx: function (s) { s.hyd.G.pump = 'off'; }, why: 'Protects the green engine pump: its system is lost.' }),
        A('BLUE ELEC PUMP', 'OFF', [B_PUMP], { clears: true, fx: function (s) { s.hyd.B.pump = 'off'; }, why: 'Protects the failed blue electric pump.' }),
        N('MANEUVER WITH CARE'),
        TITLE('HYD', 'PTU FAULT'),
        A('PTU', 'OFF', [PTU], { clears: true, fx: ptuOff, why: 'Green was lost by low level, so HYD PTU FAULT follows and asks for the PTU off: with no green fluid it would only overheat.' }),
        Q('Why is the RAT deployed in this procedure?', 'The blue electric pump has failed, so the RAT is the other source for blue',
          ['To power the green system', 'To supply the emergency generator only', 'It is always deployed with a dual hydraulic failure'],
          'The line only appears if HYD B ELEC PUMP LO PR. With the RAT out, keep the speed above 140 kt (MIN RAT SPD).'),
        Q('With the RAT out, what is the minimum speed shown on the STATUS?', '140 kt', ['100 kt', '180 kt', 'VLS'],
          'STATUS: MIN RAT SPD 140 KT (if the RAT is out), so that the RAT keeps enough output.'),
        Q('At what pressure does HYD G+B SYS LO PR trigger?', 'Green and blue both at or below 1450 PSI', ['Both below 3000 PSI', 'Both below 500 PSI', 'When either reservoir is low'],
          'It triggers when green and blue are at or below 1450 PSI, and resets when the pressure is back at 1750 PSI or more.'),
        Q('How is roll controlled with green and blue lost?', 'By spoilers 2 and 4 (yellow)', ['By the ailerons on yellow', 'By the rudder only', 'By spoiler 3'],
          'Both ailerons are G+B, so they are lost (L+R AIL on INOP SYS). Spoilers 2 and 4 are yellow and give roll control.')
      ],
      sts: { left: [['MIN RAT SPD.........140 KT', 'c'], ['MAX SPEED........320/.77', 'c'], ['MANEUVER WITH CARE', 'c'], ['SPD BRK.......DO NOT USE', 'c'],
        ['FOR GA: MAX PITCH 15 DEG', 'c'], ['FUEL CONSUMPT INCRSD', 'c'], ['APPR PROC DUAL HYD LO PR', 'w'], ['-A/THR...............OFF', 'c'], ['FOR LDG.......FLAP LVR 3', 'c'],
        ['GPWS LDG FLAP 3.......ON', 'c'], ['WHEN SPD 200 KT:', 'w'], ['-L/G GRVTY PROC...APPLY', 'c'], ['APPR SPD.....VREF+30 KT', 'c'], ['LDG DIST PROC.....APPLY', 'c'],
        ['ALTN LAW: PROT LOST', 'a'], ['WHEN L/G DN: DIRECT LAW', 'a'], ['FMS PRED UNRELIABLE', 'c'], ['FLAPS SLOW', 'g']],
        inop: ['G+B HYD', 'F/CTL PROT', 'L ELEV', 'L+R AIL', 'SPLR 1+3+5', 'SLATS', 'AP 1+2', 'AUTO BRK', 'NORM BRK', 'L/G RETRACT', 'REVERSER 1', 'G ENG 1 PUMP', 'B ELEC PUMP', 'YAW DAMPER 1', 'CAT 2', 'GLS AUTOLAND'] },
      statusQ: Q('Why does the STATUS ask for the gear to be extended at 200 kt?', 'To revert sooner to direct law, which gives better pitch control below 200 kt',
        ['Because the gear is slow to extend by gravity', 'To reduce the landing distance', 'Because flaps cannot be extended with the gear up'],
        'With one elevator and all slats lost, direct law (from gear extension) gives better pitch control than alternate law below 200 kt. The gear uses L/G GRVTY PROC, and APPR SPD is VREF + 30 kt.')
    },

    // ECAM display sequence for G+Y: laid out from the owner's ReadECAM slides of the
    // E/WD, SD and STATUS pages (displays only; questions and notes are our own).
    'hyd-gy': {
      title: 'HYD G+Y SYS LO PR', sysWord: 'HYD', level: 3, sd: 'HYD', phase: 'Climb · FL350',
      brief: 'Climbing. The green and yellow reservoirs both empty: green and yellow pressure fall below 1450 PSI. Only blue remains, and the autopilot disconnects.',
      learn: HYD_LEARN.concat([
        'The alert triggers when green and yellow are both at or below 1450 PSI, and resets at 1750 PSI.',
        'With G+Y lost: alternate law (protections lost), stabilizer and flaps lost, slats slow, spoilers 1, 2, 4 and 5 and both reversers lost, no anti-skid or nose wheel steering, gear by gravity, braking on the yellow accumulator only.',
        'After the procedure, ECAM shows the F/CTL ALTN LAW alert, then the secondary failures (*WHEEL, *F/CTL) one page at a time, then STATUS. Each is reviewed and cleared with CLR.']),
      pre: AP_OFF,
      memo: [{ t: 'LAND ASAP', c: 'r' }, { t: 'F/CTL', c: 'a' }, { t: '*WHEEL', c: 'a' }, { t: '*F/CTL', c: 'a' }],
      memoDone: [{ t: 'LAND ASAP', c: 'r' }, { t: '*WHEEL', c: 'a' }, { t: '*F/CTL', c: 'a' }],
      setup: function (s) { var g = s.hyd.G, y = s.hyd.Y; g.rsvr = y.rsvr = 'lo'; g.qty = y.qty = 0.05; g.leak = y.leak = true; g.p = y.p = 0; s.fctl.law = 'ALTN'; },
      lights: [G_PUMP, Y_PUMP, PTU],
      steps: [
        MASTER,
        ANC('AP OFF, dual hydraulic failure: green and yellow.'),
        Q('The autopilot has disconnected with the warning. What comes first?', 'Fly the aircraft: aviate, then navigate, then communicate',
          ['Start the ECAM actions straight away', 'Re-engage the autopilot', 'Call ATC and declare an emergency'],
          'Both autopilots are lost with G+Y (AP 1+2 on INOP SYS). The PF flies manually and keeps control of the flight path; the ECAM actions come once the aircraft is under control.'),
        A('PTU', 'OFF', [PTU], { clears: true, fx: ptuOff, why: 'Nothing to transfer between two depressurised systems; the PTU would only overheat.' }),
        A('GREEN ENG 1 PUMP', 'OFF', [G_PUMP], { clears: true, fx: function (s) { s.hyd.G.pump = 'off'; }, why: 'Protects the green engine pump: its system is lost.' }),
        A('YELLOW ENG 2 PUMP', 'OFF', [Y_PUMP], { clears: true, fx: function (s) { s.hyd.Y.pump = 'off'; }, why: 'Protects the yellow engine pump: its system is lost.' }),
        Q('At what pressure does HYD G+Y SYS LO PR trigger?', 'Green and yellow both at or below 1450 PSI', ['Both below 3000 PSI', 'Both below 500 PSI', 'When either reservoir is low'],
          'It triggers when green and yellow are at or below 1450 PSI, and resets when the pressure is back at 1750 PSI or more.'),
        N('MANEUVER WITH CARE'),
        N('HYD PTU FAULT', 'a', { word: 'HYD', gone: true }),
        N('F/CTL ALTN LAW', 'a', { word: 'F/CTL', after: true }),
        N('     (PROT LOST)', 'a', { after: true }),
        N('MAX SPEED.......320/.77', 'c', { after: true })
      ],
      seq: [
        { lines: [N('F/CTL ALTN LAW', 'a', { word: 'F/CTL', boxed: true }), N('     (PROT LOST)', 'a'), N('MAX SPEED.......320/.77')], memo: [{ t: 'LAND ASAP', c: 'r' }, { t: '*WHEEL', c: 'a' }, { t: '*F/CTL', c: 'a' }],
          sd: 'HYD', text: 'F/CTL ALTN LAW is now shown: note the protections lost and the maximum speed.', note: 'HYD G+Y cleared. The next alert is F/CTL ALTN LAW.',
          q: Q('Why is the maximum speed limited to 320 kt / M .77?', 'In alternate law the high-speed protection is lost', ['To save fuel', 'Because the flaps are lost', 'To keep the RAT out'],
            'With the protections lost (PROT LOST), the aircraft is no longer protected against overspeed, so the speed is limited to 320 kt / M .77.') },
        { lines: [], memo: [{ t: 'LAND ASAP', c: 'r' }, { t: '*WHEEL', c: 'a' }, { t: '*F/CTL', c: 'a' }], sd: 'WHEEL',
          text: 'Secondary failure *WHEEL: the SD shows the WHEEL page. Check what is left for stopping.', note: 'ECAM shows the WHEEL page for the secondary failure.',
          q: Q('From the WHEEL page, what is left for stopping after landing?', 'Alternate braking on the yellow accumulator only, no anti-skid, no autobrake, ground spoiler 3 only',
            ['Normal braking with anti-skid', 'Autobrake LO and both reversers', 'No braking at all'],
            'NORM BRK, ANTI SKID and AUTO BRK are amber; ALTN BRK shows ACCU ONLY. Only spoiler 3 (blue) extends and both reversers are lost. Nose wheel steering is lost too, so the aircraft cannot be taxied off the runway.') },
        { lines: [], memo: [{ t: 'LAND ASAP', c: 'r' }, { t: '*F/CTL', c: 'a' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: the SD shows the F/CTL page. Check what is left to fly the aircraft.', note: 'ECAM shows the F/CTL page for the secondary failure.',
          q: Q('From the F/CTL page, is the aircraft still trimmable in pitch?', 'No: the THS (G+Y) is frozen; pitch is by the elevators on blue',
            ['Yes, with the trim wheel on blue', 'Yes, the THS moves slowly on blue', 'Only with the autopilot'],
            'PITCH TRIM shows G and Y amber and the trim value amber: the stabilizer is lost at its last position. Both elevators work on blue, the ailerons on blue, spoiler 3 for roll, and the rudder on blue.') },
        { lines: [], memo: [{ t: 'LAND ASAP', c: 'r' }], sd: 'STS',
          sts: { left: [['MAX SPEED........320/.77', 'c'], ['MAX BRK PR.......1000PSI', 'c'], ['MANEUVER WITH CARE', 'c'], ['', 'c'], [' -FOR LDG.....USE FLAP 3', 'c'], [' -GPWS FLAP MODE.....OFF', 'c'],
            [' .WHEN CONF 3 AND VAPP:', 'w'], [' -L/G.........GRVTY EXTN', 'c'], ['APPR SPD : VREF + 25 KT', 'c'], ['LDG DIST PROC......APPLY', 'c'], ['', 'c'],
            ['ALTN LAW : PROT LOST', 'g'], ['WHEN L/G DN : DIRECT LAW', 'g'], ['BRK Y ACCU PR ONLY', 'g'], ['SLATS SLOW', 'g']],
            inop: [['G+Y HYD', 'r'], 'F/CTL PROT', 'STABILIZER', 'REVERSER 1+2', 'SPLR 1+2+4+5', 'FLAPS', 'YAW DAMPER', 'AP 1+2', 'CAT 2', 'ANTI SKID', 'N/W STRG', 'NORM BRK', 'AUTO BRK', 'L/G RETRACT', 'CARGO DOOR', 'G ENG 1 PUMP', 'Y ENG 2 PUMP'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failures reviewed. STATUS is shown.',
          task: T('STATUS: GPWS FLAP MODE OFF (overhead GPWS panel, left side).', { ctl: ['GPWS', 'FLAP\nMODE', 1], sel: true },
            'GPWS FLAP MODE OFF: the landing is made in CONF 3 with the flaps lost, so the "too low flaps" warning is inhibited.'),
          q: Q('When does the STATUS ask for the gravity gear extension?', 'When in CONF 3 and stabilised at VAPP', ['At 200 kt', 'Before descent', 'At 1000 ft AGL'],
            'Being stabilised at VAPP before the gear goes down lets the aircraft be trimmed for the approach, because the stabilizer is lost. APPR SPD is VREF + 25 kt.') }
      ]
    },

    // HYD procedures with no earlier drill, from the owner's FCOM (PRO-ABN-HYD, Nov 2021). Hydraulic
    // E/WD lines and STATUS follow the FCOM text; STATUS/INOP lines still to be checked against the owner's screenshots.
    // Source: FCOM PRO-ABN-HYD (Nov 2021) HYD B RSVR LO LVL; STATUS/INOP lines still to come from the owner's screenshots
    'hyd-b-lvl': {
      title: 'HYD B RSVR LO LVL', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL350',
      brief: 'FCOM: cruise at FL350. The blue reservoir level falls below its limit: a leak in the blue system.',
      learn: HYD_LEARN.concat(['The alert comes when the blue fluid quantity is below 2.4 litres. Blue has only its electric pump to switch off: there is no PTU to isolate.']),
      setup: function (s) { var b = s.hyd.B; b.rsvr = 'lo'; b.qty = 0.05; b.leak = true; b.p = 0; },
      lights: [B_PUMP],
      memo: [{ t: '*F/CTL', c: 'a' }],
      steps: [
        MASTER,
        A('BLUE ELEC PUMP', 'OFF', B_PUMP, { clears: true, fx: function (s) { s.hyd.B.pump = 'off'; }, why: 'Without fluid the pump would run dry and overheat.' }),
        N('B SYS LO PR', 'a'),
        Q('Why does this alert also list EMER GEN as inoperative on STATUS?', 'The RAT, which drives the emergency generator, uses the blue system', ['The emergency generator runs from the green system', 'The blue pump supplies the batteries', 'The generator is switched off with the pump'],
          'The RAT pressurises the blue system, and that turns the emergency generator. With the blue fluid lost, the RAT has nothing to work on.')
      ],
      seq: [
        { lines: [], memo: [{ t: '*F/CTL', c: 'a' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: the SD shows the F/CTL page. Check what is left to fly the aircraft.', note: 'ECAM shows the F/CTL page for the secondary failure.' },
        { lines: [], memo: [], sd: 'STS',
          sts: { left: [['LDG DIST PROC......APPLY', 'c'], ['FUEL CONSUMPT INCRSD', 'c'], ['FMS PRED UNRELIABLE', 'c'], ['SLATS SLOW', 'g'], ['CAT 3 SINGLE ONLY', 'g']],
            inop: ['B HYD', 'SPLR 3', 'CAT 3 DUAL', 'EMER GEN', 'B ELEC PUMP', 'STEEP APPR'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failure reviewed. STATUS is shown.' }
      ]
    },

    // Source: FCOM PRO-ABN-HYD (Nov 2021) HYD B RSVR OVHT; STATUS/INOP lines still to come from the owner's screenshots
    'hyd-b-ovht': {
      title: 'HYD B RSVR OVHT', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL350',
      brief: 'FCOM: cruise at FL350. The blue reservoir fluid is too hot: 93 degrees C or more.',
      learn: HYD_LEARN.concat(['The alert resets when the temperature falls back to 88 degrees C. If it does, the blue electric pump may be put back to AUTO for the approach.']),
      setup: function (s) { s.hyd.B.fail = true; s.hyd.B.p = 0; },
      lights: [B_PUMP],
      memo: [{ t: '*F/CTL', c: 'a' }],
      steps: [
        MASTER,
        A('BLUE ELEC PUMP', 'OFF', B_PUMP, { clears: true, fx: function (s) { s.hyd.B.pump = 'off'; }, why: 'Stops the pump heating the fluid further.' }),
        N('B SYS LO PR', 'a'),
        Q('When may the blue electric pump be used again?', 'On the approach, if the overheat indication has gone out', ['Never, for the rest of the flight', 'As soon as the alert is cleared with CLR', 'Only after landing'],
          'STATUS gives IF BLUE OVHT OUT: BLUE ELEC PUMP AUTO. The system is only recovered when the fluid has cooled.')
      ],
      seq: [
        { lines: [], memo: [{ t: '*F/CTL', c: 'a' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: the SD shows the F/CTL page. Check what is left to fly the aircraft.', note: 'ECAM shows the F/CTL page for the secondary failure.' },
        { lines: [], memo: [], sd: 'STS',
          sts: { left: [['APPR PROC HYD LO PR', 'w'], ['.IF BLUE OVHT OUT:', 'w'], ['-BLUE ELEC PUMP......AUTO', 'c'], ['.IF SYS NOT RECOVERED:', 'w'], ['LDG DIST PROC......APPLY', 'c'], ['FUEL CONSUMPT INCRSD', 'c'], ['FMS PRED UNRELIABLE', 'c'], ['SLATS SLOW', 'g'], ['CAT 3 SINGLE ONLY', 'g']],
            inop: ['B HYD', 'SPLR 3', 'CAT 3 DUAL', 'B ELEC PUMP', 'STEEP APPR'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failure reviewed. STATUS is shown.' }
      ]
    },

    // Source: FCOM PRO-ABN-HYD (Nov 2021) HYD B RSVR LO AIR PR; STATUS/INOP lines still to come from the owner's screenshots
    'hyd-b-air': {
      title: 'HYD B RSVR LO AIR PR', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL350',
      brief: 'FCOM: cruise at FL350. The air pressure in the blue reservoir is low and the blue pressure starts to fluctuate.',
      learn: HYD_LEARN.concat(['The reservoir is pressurised with air so the pump is fed fluid. Low air pressure risks cavitation, which gets worse with altitude: after descending, the system may come back.']),
      setup: function (s) { s.hyd.B.p = 2200; },
      lights: [B_PUMP],
      memo: [{ t: '*F/CTL', c: 'a' }],
      steps: [
        MASTER,
        N('.IF PRESS FLUCTUATES :', 'w'),
        A('BLUE ELEC PUMP', 'OFF', B_PUMP, { clears: true, fx: function (s) { s.hyd.B.pump = 'off'; s.hyd.B.p = 0; }, why: 'A fluctuating pump is switched off before it damages the system.' }),
        N('B SYS LO PR', 'a'),
        Q('Why can the blue pump be tried again later on the approach?', 'Lower altitude means less risk of cavitation with low air pressure', ['The air pressure is restored by the RAT', 'The PTU refills the reservoir', 'The pump is reset by CLR'],
          'The risk of cavitation rises with altitude, so after descending the system may recover. STATUS gives BLUE ELEC PUMP AUTO for the approach.')
      ],
      seq: [
        { lines: [], memo: [{ t: '*F/CTL', c: 'a' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: the SD shows the F/CTL page. Check what is left to fly the aircraft.', note: 'ECAM shows the F/CTL page for the secondary failure.' },
        { lines: [], memo: [], sd: 'STS',
          sts: { left: [['APPR PROC HYD LO PR', 'w'], ['-BLUE ELEC PUMP......AUTO', 'c'], ['.IF SYS NOT RECOVERED:', 'w'], ['LDG DIST PROC......APPLY', 'c'], ['FUEL CONSUMPT INCRSD', 'c'], ['FMS PRED UNRELIABLE', 'c'], ['SLATS SLOW', 'g'], ['CAT 3 SINGLE ONLY', 'g']],
            inop: ['B HYD', 'SPLR 3', 'CAT 3 DUAL', 'B ELEC PUMP', 'STEEP APPR'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failure reviewed. STATUS is shown.' }
      ]
    },

    // Source: FCOM PRO-ABN-HYD (Nov 2021) HYD G ENG 1 PUMP LO PR (PTU OPERATIVE); the PTU INOPERATIVE version is not drilled
    'hyd-g-pump': {
      title: 'HYD G ENG 1 PUMP LO PR', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL360',
      brief: 'FCOM: cruise at FL360. The green engine-driven pump loses pressure. The PTU is working and keeps green pressurised from yellow.',
      learn: HYD_LEARN.concat(['The alert triggers when the pump outlet pressure is at or below 1750 PSI, and resets at 2200 PSI.']),
      setup: function (s) { s.hyd.G.fail = true; s.hyd.ptuActive = true; },
      lights: [G_PUMP],
      memo: [{ t: 'HYD PTU', c: 'g' }],
      steps: [
        MASTER,
        A('GREEN ENG 1 PUMP', 'OFF', G_PUMP, { clears: true, fx: function (s) { s.hyd.G.pump = 'off'; }, why: 'Protects the failed pump. The PTU keeps green pressurised.' }),
        Q('With the PTU working, what happens to the green system?', 'It stays pressurised, powered from yellow', ['It is lost and the gear must be gravity extended', 'The RAT takes it over', 'The blue electric pump takes it over'],
          'The PTU transfers power from yellow to green, so only the pump itself is lost (G ENG 1 PUMP on INOP SYS). If the PTU were also lost, green would be gone.')
      ],
      sts: { left: [], inop: ['G ENG 1 PUMP'] },
      statusQ: Q('Why is the PTU not switched off here?', 'It is what keeps the green system pressurised', ['It would overheat with the pump off', 'It is needed to charge the accumulator', 'It must be off whenever a pump is off'],
        'The PTU is a normal part of the recovery with a single pump loss. It is switched off only if a reservoir is low or overheated.')
    },

    // Source: FCOM PRO-ABN-HYD (Nov 2021) HYD G RSVR OVHT; STATUS/INOP lines still to come from the owner's screenshots
    'hyd-g-ovht': {
      title: 'HYD G RSVR OVHT', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL370',
      brief: 'FCOM: cruise at FL370. The green reservoir fluid is too hot: 93 degrees C or more.',
      learn: HYD_LEARN.concat(['The alert resets at 88 degrees C. If the overheat goes out, the engine pump can be switched on again for the approach.']),
      setup: function (s) { s.hyd.G.fail = true; s.hyd.G.p = 0; },
      lights: [G_PUMP, PTU],
      memo: [{ t: '*WHEEL', c: 'a' }, { t: '*F/CTL', c: 'a' }],
      steps: [
        MASTER,
        A('PTU', 'OFF', PTU, { clears: true, fx: ptuOff, why: 'The PTU would pass the heat and load to yellow.' }),
        A('GREEN ENG 1 PUMP', 'OFF', G_PUMP, { clears: true, fx: function (s) { s.hyd.G.pump = 'off'; }, why: 'Stops the pump heating the fluid further.' }),
        N('G ENG 1 PUMP LO PR', 'a'),
        N('G SYS LO PR', 'a'),
        Q('When may the green engine pump be used again?', 'On the approach, if the overheat indication has gone out', ['Never, for the rest of the flight', 'As soon as CLR is pressed', 'Only with the PTU on'],
          'STATUS gives IF GREEN OVHT OUT: GREEN ENG 1 PUMP ON. If green is not recovered, the gear is extended by gravity.')
      ],
      seq: [
        { lines: [], memo: [{ t: '*WHEEL', c: 'a' }, { t: '*F/CTL', c: 'a' }], sd: 'WHEEL',
          text: 'Secondary failure *WHEEL: the SD shows the WHEEL page. Check what is left for stopping.', note: 'ECAM shows the WHEEL page for the secondary failure.' },
        { lines: [], memo: [{ t: '*F/CTL', c: 'a' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: the SD shows the F/CTL page. Check what is left to fly the aircraft.', note: 'ECAM shows the F/CTL page for the secondary failure.' },
        { lines: [], memo: [], sd: 'STS',
          sts: { left: [['APPR PROC HYD LO PR', 'w'], ['.IF GREEN OVHT OUT:', 'w'], ['-GREEN ENG 1 PUMP.....ON', 'c'], ['.IF HYD NOT RECOVERED:', 'w'], ['-L/G.........GRVTY EXTN', 'c'], ['LDG DIST PROC......APPLY', 'c'], ['FUEL CONSUMPT INCRSD', 'c'], ['FMS PRED UNRELIABLE', 'c'], ['SLATS/FLAPS SLOW', 'g'], ['CAT 3 SINGLE ONLY', 'g']],
            inop: ['G HYD', 'SPLR 1+5', 'CAT 3 DUAL', 'N/W STRG', 'AUTO BRK', 'NORM BRK', 'L/G RETRACT', 'REVERSER 1', 'YAW DAMPER 1'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failures reviewed. STATUS is shown.' }
      ]
    },

    // Source: FCOM PRO-ABN-HYD (Nov 2021) HYD G RSVR LO AIR PR; STATUS/INOP lines still to come from the owner's screenshots
    'hyd-g-air': {
      title: 'HYD G RSVR LO AIR PR', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL370',
      brief: 'FCOM: cruise at FL370. The air pressure in the green reservoir is low and the green pressure starts to fluctuate.',
      learn: HYD_LEARN.concat(['Low reservoir air pressure risks cavitation in the pump, which is worse at altitude. After descending, the system may be restored by switching the engine pump on again.']),
      setup: function (s) { s.hyd.G.p = 2200; },
      lights: [G_PUMP, PTU],
      memo: [{ t: '*WHEEL', c: 'a' }, { t: '*F/CTL', c: 'a' }],
      steps: [
        MASTER,
        N('.IF PRESS FLUCTUATES :', 'w'),
        A('PTU', 'OFF', PTU, { clears: true, fx: ptuOff, why: 'Stops the fluctuation being passed to yellow.' }),
        A('GREEN ENG 1 PUMP', 'OFF', G_PUMP, { clears: true, fx: function (s) { s.hyd.G.pump = 'off'; s.hyd.G.p = 0; }, why: 'A fluctuating pump is switched off before it damages the system.' }),
        N('G ENG 1 PUMP LO PR', 'a'),
        N('G SYS LO PR', 'a'),
        Q('What does STATUS ask once the aircraft is lower?', 'To switch the green engine pump on again, to try to recover green', ['To leave the pump off until landing', 'To extend the gear by gravity at once', 'To switch the PTU on'],
          'Cavitation risk falls with altitude, so green may come back. If it does not, the gear is extended by gravity.')
      ],
      seq: [
        { lines: [], memo: [{ t: '*WHEEL', c: 'a' }, { t: '*F/CTL', c: 'a' }], sd: 'WHEEL',
          text: 'Secondary failure *WHEEL: the SD shows the WHEEL page. Check what is left for stopping.', note: 'ECAM shows the WHEEL page for the secondary failure.' },
        { lines: [], memo: [{ t: '*F/CTL', c: 'a' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: the SD shows the F/CTL page. Check what is left to fly the aircraft.', note: 'ECAM shows the F/CTL page for the secondary failure.' },
        { lines: [], memo: [], sd: 'STS',
          sts: { left: [['APPR PROC HYD LO PR', 'w'], ['-GREEN ENG 1 PUMP.....ON', 'c'], ['.IF HYD NOT RECOVERED:', 'w'], ['-L/G.........GRVTY EXTN', 'c'], ['LDG DIST PROC......APPLY', 'c'], ['FUEL CONSUMPT INCRSD', 'c'], ['FMS PRED UNRELIABLE', 'c'], ['ALTN Y BRK WITH A/SKID', 'g'], ['SLATS/FLAPS SLOW', 'g'], ['CAT 3 SINGLE ONLY', 'g']],
            inop: ['G HYD', 'SPLR 1+5', 'CAT 3 DUAL', 'N/W STRG', 'AUTO BRK', 'NORM BRK', 'L/G RETRACT', 'REVERSER 1', 'YAW DAMPER 1'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failures reviewed. STATUS is shown.' }
      ]
    },

    // Source: FCOM PRO-ABN-HYD (Nov 2021) HYD Y ELEC PUMP LO PR OR OVHT; STATUS/INOP lines still to come from the owner's screenshots
    'hyd-y-elec': {
      title: 'HYD Y ELEC PUMP LO PR', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL360',
      brief: 'FCOM: cruise at FL360. The yellow electric pump, in use as a back-up, loses pressure (or overheats).',
      learn: HYD_LEARN.concat(['The yellow electric pump is normally off. The alert comes with the pump ON and neither the engine 2 pump nor the PTU able to pressurise yellow.']),
      setup: function (s) { s.hyd.Y.p = 0; s.hyd.Y.elec = 'on'; },
      lights: [Y_ELEC],
      memo: [{ t: '*F/CTL', c: 'a' }],
      steps: [
        MASTER,
        A('YELLOW ELEC PUMP', 'OFF', Y_ELEC, { sel: false, clears: true, fx: function (s) { s.hyd.Y.elec = 'off'; }, why: 'Protects the failed pump.' }),
        N('Y SYS LO PR', 'a'),
        N('-BRK Y ACCU PR..MONITOR'),
        Q('Why is the brake yellow accumulator pressure monitored?', 'A pipe break could lose the system and the accumulator fluid together', ['The accumulator feeds the PTU', 'Yellow pressure is needed to extend the gear', 'It shows whether the pump can restart'],
          'If the accumulator is lost too, only normal (green) braking is left. The parking brake must then not be used and the chocks must be in place before engine 1 is shut down.')
      ],
      seq: [
        { lines: [], memo: [{ t: '*F/CTL', c: 'a' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: the SD shows the F/CTL page. Check what is left to fly the aircraft.', note: 'ECAM shows the F/CTL page for the secondary failure.' },
        { lines: [], memo: [], sd: 'STS',
          sts: { left: [['APPR PROC HYD LO PR', 'w'], ['.IF YELLOW OVHT OUT:', 'w'], ['-YELLOW ENG 2 PUMP.....ON', 'c'], ['-PTU................AUTO', 'c'], ['LDG DIST PROC......APPLY', 'c'], ['FUEL CONSUMPT INCRSD', 'c'], ['FMS PRED UNRELIABLE', 'c'], ['FLAPS SLOW', 'g'], ['CAT 3 SINGLE ONLY', 'g']],
            inop: ['Y HYD', 'SPLR 2+4', 'CAT 3 DUAL', 'REVERSER 2', 'Y ELEC PUMP', 'YAW DAMPER 2'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failure reviewed. STATUS is shown.' }
      ]
    },

    // Source: FCOM PRO-ABN-HYD (Nov 2021) HYD Y RSVR LO LVL; STATUS/INOP lines still to come from the owner's screenshots
    'hyd-y-lvl': {
      title: 'HYD Y RSVR LO LVL', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL360',
      brief: 'FCOM: cruise at FL360. The yellow reservoir level falls below its limit: a leak in the yellow system.',
      learn: HYD_LEARN.concat(['The alert comes when the yellow fluid quantity is below 3.5 litres. The PTU and both yellow pumps are switched off so they do not run dry.']),
      setup: function (s) { var y = s.hyd.Y; y.rsvr = 'lo'; y.qty = 0.05; y.leak = true; y.p = 0; },
      lights: [Y_PUMP, PTU],
      memo: [{ t: '*F/CTL', c: 'a' }],
      steps: [
        MASTER,
        A('PTU', 'OFF', PTU, { clears: true, fx: ptuOff, why: 'The PTU would run against an empty yellow system.' }),
        A('YELLOW ENG 2 PUMP', 'OFF', Y_PUMP, { clears: true, fx: function (s) { s.hyd.Y.pump = 'off'; }, why: 'Stops the pump running dry.' }),
        A('YELLOW ELEC PUMP', 'OFF', Y_ELEC, { sel: false, fx: function (s) { s.hyd.Y.elec = 'off'; }, why: 'The electric pump must not be used either: it is left off.' }),
        N('-BRK Y ACCU PR..MONITOR'),
        N('Y ENG 2 PUMP LO PR', 'a'),
        N('Y SYS LO PR', 'a'),
        Q('Why is the brake accumulator checked with a yellow leak?', 'A pipe break could lose the system and the accumulator fluid together', ['The accumulator drives the PTU', 'It is needed to lower the flaps', 'It powers the cargo door'],
          'Watch the accumulator gauge for about 10 minutes. If it falls, only green normal braking is left: no parking brake, and chocks in place before engine 1 is shut down.')
      ],
      seq: [
        { lines: [], memo: [{ t: '*F/CTL', c: 'a' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: the SD shows the F/CTL page. Check what is left to fly the aircraft.', note: 'ECAM shows the F/CTL page for the secondary failure.' },
        { lines: [], memo: [], sd: 'STS',
          sts: { left: [['LDG DIST PROC......APPLY', 'c'], ['FUEL CONSUMPT INCRSD', 'c'], ['FMS PRED UNRELIABLE', 'c'], ['FLAPS SLOW', 'g'], ['CAT 3 SINGLE', 'g']],
            inop: ['Y HYD', 'SPLR 2+4', 'CAT 3 DUAL', 'REVERSER 2', 'CARGO DOOR', 'YAW DAMPER 2'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failure reviewed. STATUS is shown.' }
      ]
    },

    // Source: FCOM PRO-ABN-HYD (Nov 2021) HYD Y RSVR OVHT; STATUS/INOP lines still to come from the owner's screenshots
    'hyd-y-ovht': {
      title: 'HYD Y RSVR OVHT', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL360',
      brief: 'FCOM: cruise at FL360. The yellow reservoir fluid is too hot: 93 degrees C or more.',
      learn: HYD_LEARN.concat(['The alert resets at 88 degrees C. If the overheat goes out, the engine 2 pump can be switched on again for the approach.']),
      setup: function (s) { s.hyd.Y.fail = true; s.hyd.Y.p = 0; },
      lights: [Y_PUMP, PTU],
      memo: [{ t: '*F/CTL', c: 'a' }],
      steps: [
        MASTER,
        A('PTU', 'OFF', PTU, { clears: true, fx: ptuOff, why: 'The PTU would pass the load to green while yellow is hot.' }),
        A('YELLOW ENG 2 PUMP', 'OFF', Y_PUMP, { clears: true, fx: function (s) { s.hyd.Y.pump = 'off'; }, why: 'Stops the pump heating the fluid further.' }),
        A('YELLOW ELEC PUMP', 'OFF', Y_ELEC, { sel: false, fx: function (s) { s.hyd.Y.elec = 'off'; }, why: 'The electric pump would heat the same fluid: it stays off.' }),
        N('-BRK Y ACCU PR..MONITOR'),
        N('Y ENG 2 PUMP LO PR', 'a'),
        N('Y SYS LO PR', 'a'),
        Q('What may be done on the approach if the overheat indication has gone out?', 'Switch the yellow engine 2 pump ON again', ['Switch the PTU to the test position', 'Use the hand pump', 'Nothing: yellow is lost for the flight'],
          'STATUS gives IF YELLOW OVHT OUT: YELLOW ENG 2 PUMP ON. Otherwise yellow stays off and the landing distance procedure applies.')
      ],
      seq: [
        { lines: [], memo: [{ t: '*F/CTL', c: 'a' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: the SD shows the F/CTL page. Check what is left to fly the aircraft.', note: 'ECAM shows the F/CTL page for the secondary failure.' },
        { lines: [], memo: [], sd: 'STS',
          sts: { left: [['APPR PROC HYD LO PR', 'w'], ['.IF YELLOW OVHT OUT:', 'w'], ['-YELLOW ENG 2 PUMP.....ON', 'c'], ['.IF NOT RECOVERED:', 'w'], ['LDG DIST PROC......APPLY', 'c'], ['FUEL CONSUMPT INCRSD', 'c'], ['FMS PRED UNRELIABLE', 'c'], ['FLAPS SLOW', 'g'], ['CAT 3 SINGLE', 'g']],
            inop: ['Y HYD', 'SPLR 2+4', 'CAT 3 DUAL', 'REVERSER 2', 'YAW DAMPER 2'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failure reviewed. STATUS is shown.' }
      ]
    },

    // Source: FCOM PRO-ABN-HYD (Nov 2021) HYD Y RSVR LO AIR PR; STATUS/INOP lines still to come from the owner's screenshots
    'hyd-y-air': {
      title: 'HYD Y RSVR LO AIR PR', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL360',
      brief: 'FCOM: cruise at FL360. The air pressure in the yellow reservoir is low and the yellow pressure starts to fluctuate.',
      learn: HYD_LEARN.concat(['Low reservoir air pressure risks cavitation, worse at altitude. After descending, the system may be restored by switching the engine 2 pump on again.']),
      setup: function (s) { s.hyd.Y.p = 2200; },
      lights: [Y_PUMP, PTU],
      memo: [{ t: '*F/CTL', c: 'a' }],
      steps: [
        MASTER,
        N('.IF PRESS FLUCTUATES :', 'w'),
        A('PTU', 'OFF', PTU, { clears: true, fx: ptuOff, why: 'Stops the fluctuation being passed to green.' }),
        A('YELLOW ENG 2 PUMP', 'OFF', Y_PUMP, { clears: true, fx: function (s) { s.hyd.Y.pump = 'off'; s.hyd.Y.p = 0; }, why: 'A fluctuating pump is switched off before it damages the system.' }),
        A('YELLOW ELEC PUMP', 'OFF', Y_ELEC, { sel: false, fx: function (s) { s.hyd.Y.elec = 'off'; }, why: 'The electric pump would draw from the same reservoir: it stays off.' }),
        N('-BRK Y ACCU PR..MONITOR'),
        N('Y ENG 2 PUMP LO PR', 'a'),
        N('Y SYS LO PR', 'a'),
        Q('Why can the system be recovered later in the descent?', 'The lower the altitude, the less the risk of cavitation at low air pressure', ['The RAT refills the reservoir', 'The PTU restores the air pressure', 'The accumulator recharges the system'],
          'STATUS gives YELLOW ENG 2 PUMP ON for the approach. If the system is not recovered, the landing distance procedure applies.')
      ],
      seq: [
        { lines: [], memo: [{ t: '*F/CTL', c: 'a' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: the SD shows the F/CTL page. Check what is left to fly the aircraft.', note: 'ECAM shows the F/CTL page for the secondary failure.' },
        { lines: [], memo: [], sd: 'STS',
          sts: { left: [['APPR PROC HYD LO PR', 'w'], ['-YELLOW ENG 2 PUMP.....ON', 'c'], ['.IF NOT RECOVERED:', 'w'], ['LDG DIST PROC......APPLY', 'c'], ['FUEL CONSUMPT INCRSD', 'c'], ['FMS PRED UNRELIABLE', 'c'], ['FLAPS SLOW', 'g'], ['CAT 3 SINGLE', 'g']],
            inop: ['Y HYD', 'SPLR 2+4', 'CAT 3 DUAL', 'REVERSER 2', 'YAW DAMPER 2'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failure reviewed. STATUS is shown.' }
      ]
    },

    // Source: FCOM PRO-ABN-HYD (Nov 2021) HYD PTU FAULT; the FCOM lists only PTU INOP on STATUS
    'hyd-ptu': {
      title: 'HYD PTU FAULT', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL350',
      brief: 'FCOM: cruise at FL350. The green reservoir is low and the PTU is running against the loss of pressure.',
      learn: HYD_LEARN.concat(['In flight the alert comes when the PTU is in AUTO and cannot run because a green or yellow reservoir is low and that system is at low pressure.']),
      setup: function (s) { var g = s.hyd.G; g.rsvr = 'lo'; g.qty = 0.2; },
      lights: [PTU],
      memo: [],
      steps: [
        MASTER,
        N('.IF G OR Y RSVR LO LVL AND SYS LO PR :', 'w'),
        A('PTU', 'OFF', PTU, { clears: true, fx: ptuOff, why: 'With a low reservoir the PTU would only take power from the other system and heat.' }),
        Q('What does switching the PTU off protect?', 'The other system, which would be drawn down feeding a leaking one', ['The RAT', 'The blue electric pump', 'The accumulator charge'],
          'The PTU moves power between green and yellow. With one of them losing fluid it does harm, so it is isolated.')
      ],
      sts: { left: [], inop: ['PTU'] },
      statusQ: Q('What is shown as inoperative on STATUS?', 'The PTU only', ['The green hydraulic system', 'Both engine pumps', 'The blue system'],
        'Only the PTU is lost: both pumps and all three systems remain.')
    },

    // Source: FCOM PRO-ABN-HYD (Nov 2021) HYD RAT FAULT (crew awareness, STATUS RAT INOP)
    'hyd-rat': {
      title: 'HYD RAT FAULT', sysWord: 'HYD', level: 2, sd: 'HYD', phase: 'Cruise · FL350',
      brief: 'FCOM: cruise at FL350. The RAT is not fully stowed, or its pump is not available. Nothing is asked of the crew except to know the RAT cannot be relied on.',
      learn: HYD_LEARN.concat(['The alert comes when the RAT is not fully stowed, pressure is present in its stowing actuator, or its pump is not available.']),
      memo: [],
      steps: [
        MASTER,
        Q('What does the FCOM ask the crew to do for this alert?', 'Crew awareness: there is no action', ['Press RAT MAN ON to test it', 'Switch the blue electric pump off', 'Switch the PTU off'],
          'Only the loss of the RAT is shown on STATUS. Blue still has its electric pump; the RAT matters only if both main AC buses are lost.')
      ],
      sts: { left: [], inop: ['RAT'] },
      statusQ: Q('When would the missing RAT matter most?', 'With both AC BUS 1 and 2 lost, when it would power blue and the emergency generator', ['With one engine out', 'During a normal landing', 'With the yellow system lost'],
        'The RAT is the back-up for blue and for the emergency generator, which feeds AC ESS and DC ESS in ELEC EMER CONFIG.')
    },

    // AUTO FLT: the E/WD lines and STATUS follow ReadECAM's slides (displays only; questions
    // and notes are our own). Where a STATUS picture could not be read, the drill says so. 0.7.86.
    'afl-fac1': {
      title: 'AUTO FLT FAC 1 FAULT', sysWord: 'AUTO FLT', level: 2, sd: null, phase: 'Cruise · FL350',
      brief: 'In cruise, FAC 1 fails. FAC 2 takes over everything it did, so both PFDs now show speeds from the same computer.',
      learn: ['Each FAC (Flight Augmentation Computer) does yaw damping and turn coordination, rudder trim, the rudder travel limit, and computes the speeds on the PFD: VLS, VFE, VMAX, green dot, S and F, and the alpha protection speeds.',
        'Normally FAC 1 feeds PFD 1 and FAC 2 feeds PFD 2. With one FAC lost, the other does it all.',
        'A FAC is reset by switching it OFF, then ON. If the FAULT light stays, it is left OFF.'],
      lights: [FAC1],
      memo: [],
      steps: [
        MASTER,
        A('FAC 1', 'OFF THEN ON', FAC1, { reset: true, sel: false, hint: 'Overhead FLT CTL panel (Captain side): FAC 1 OFF, then ON again.',
          why: 'A reset: a passing fault can clear. Here the FAULT light stays on.' }),
        Q('Why is FAC 1 switched OFF and then ON first?', 'To reset it, in case the fault was only passing', ['To test the FAULT light', 'To hand the yaw damper to the ELACs', 'To make FAC 2 take over'],
          'Many computer faults clear with a reset. FAC 2 takes over on its own anyway; the reset is a chance to get FAC 1 back.'),
        N('.IF UNSUCCESSFUL :', 'w'),
        A('FAC 1', 'OFF', FAC1, { clears: true, why: 'The reset did not work, so FAC 1 is left off. FAC 2 does all its work.' })
      ],
      // STATUS from the owner's screenshot (0.7.91).
      sts: { left: [['BOTH PFD ON SAME FAC', 'g'], ['CAT 3 SINGLE ONLY', 'g']], inop: ['CAT 3 DUAL', 'FAC 1'] },
      statusQ: Q('What does BOTH PFD ON SAME FAC tell the crew?', 'Both PFDs show speeds computed by FAC 2 alone', ['Both PFDs have lost their speed scales', 'The F/O must fly the approach', 'FAC 1 still feeds the Captain\'s PFD'],
        'With one FAC the two PFDs no longer cross-check each other\'s speeds: an error in FAC 2 would show on both sides.')
    },

    'afl-fac12': {
      title: 'AUTO FLT FAC 1+2 FAULT', sysWord: 'AUTO FLT', level: 3, tc: 'a', sd: 'F/CTL', phase: 'Cruise · FL350',
      brief: 'In cruise, both FACs fail. The autopilot and autothrust drop out, the flight controls go to alternate law, and the PFD speed scales lose their limit speeds.',
      learn: ['With both FACs lost: no autopilot or autothrust, alternate law without protections, no yaw damper beyond the ELACs\' basic function, and no characteristic speeds (VLS, VFE, VMAX, alpha speeds) on the PFDs.',
        'The rudder travel limit is frozen where it was: rudder inputs above 160 kt must be made with care.',
        'The approach is flown at VREF + 10 kt, and the landing is made in direct law once the gear is down.'],
      pre: AP_OFF.concat(ALTN_LAW, [{ text: 'MAX SPEED........320 KT', cls: 'c' }]),
      setup: function (s) { s.fctl.law = 'ALTN'; },
      lights: [FAC1, FAC2],
      memo: [],
      steps: [
        MASTER
      ].concat(ATHR_OFF('With autothrust lost, thrust stays locked where it was until the levers are moved: the pilot now sets thrust by hand.'), [
        Q('Why must the thrust levers be moved after A/THR OFF?', 'Thrust is locked at its last value until the levers are moved', ['To reset the FACs', 'To re-engage the autothrust', 'To select the alternate law'],
          'The FMA shows THR LK. Moving the levers gives the pilot manual thrust from that point.'),
        N('RUD WITH CARE ABV 160 KT'),
        A('FAC 1', 'OFF THEN ON', FAC1, { reset: true, sel: false, hint: 'Overhead FLT CTL panel (Captain side): FAC 1 OFF, then ON again.', why: 'Reset tried: FAULT stays on.' }),
        A('FAC 2', 'OFF THEN ON', FAC2, { reset: true, sel: false, hint: 'Overhead FLT CTL panel (F/O side): FAC 2 OFF, then ON again.', why: 'Reset tried: FAULT stays on.' }),
        N('.IF UNSUCCESSFUL :', 'w'),
        A('FAC 1', 'OFF', FAC1, { clears: true, why: 'Both resets failed: the FACs are left off.' }),
        A('FAC 2', 'OFF', FAC2, { clears: true, why: 'Both FACs are now off.' }),
        Q('Why "RUD WITH CARE ABV 160 KT"?', 'The rudder travel limit is frozen and no longer reduces with speed', ['The rudder has no hydraulic power', 'The yaw damper moves the rudder fully', 'The rudder trim runs away'],
          'The FACs set how far the rudder may move for the speed. Lost, the limit stays where it was, so a large input at high speed could overstress the fin.')
      ]),
      sts: { left: [['MAX SPEED........320/.77', 'c'], ['RUD WITH CARE ABV 160 KT', 'c'], ['APPR SPD: VREF + 10 KT', 'c'], ['LDG DIST PROC......APPLY', 'c'], ['ALTN LAW : PROT LOST', 'a'], ['WHEN L/G DN : DIRECT LAW', 'a']],
        inop: ['REAC W/S DET', 'F/CTL PROT', 'FAC 1+2', 'AP 1+2', 'A/THR', 'CAT 2'] },
      statusQ: Q('What changes once the gear is down?', 'The flight controls revert to direct law', ['Alternate law protections come back', 'The autothrust can be re-engaged', 'The FACs can be reset again'],
        'Direct law with the gear down means no auto trim: the PFD shows USE MAN PITCH TRIM and the pilot trims by hand.')
    },

    'afl-fcu1': {
      title: 'AUTO FLT FCU 1 FAULT', sysWord: 'AUTO FLT', level: 2, sd: null, phase: 'Cruise · FL350',
      brief: 'In cruise, one of the two FCU channels fails. The FCU keeps working on the other channel.',
      learn: ['The FCU has two independent channels. With one lost, the other runs the whole FCU; the autopilot and flight directors stay.',
        'The barometric reference settings on the EFIS panels go through the FCU, so the crew checks them against the PFDs.'],
      memo: [],
      steps: [
        MASTER,
        N('-BARO REF.............CHECK'),
        Q('Why check the BARO REF after an FCU channel fault?', 'The baro settings pass through the FCU, so they may no longer agree with the PFDs', ['The standby altimeter has failed', 'The altitude alert is lost', 'The autopilot uses QNH only'],
          'Compare the setting on each EFIS panel with both PFDs and the standby altimeter.')
      ],
      sts: { left: [], inop: ['FCU 1'] },
      statusQ: Q('With FCU 1 lost, are the autopilot and flight directors still available?', 'Yes: the FCU works on its other channel', ['No: both are lost', 'Only AP 2', 'Only the flight directors'],
        'Only one channel is lost, so INOP SYS shows FCU 1 and nothing else.')
    },

    'afl-fcu12': {
      title: 'AUTO FLT FCU 1+2 FAULT', sysWord: 'AUTO FLT', level: 3, tc: 'a', sd: null, phase: 'Cruise · FL350',
      brief: 'In cruise, both FCU channels fail. The autopilot and autothrust drop out and the FCU can no longer be used.',
      learn: ['With the FCU lost: no autopilot, autothrust or flight directors, and no FCU target selection. The aircraft is flown by hand.',
        'The PFD altimeters revert to STD (1013 hPa). Only the standby altimeter can be set to QNH, so it is used near the ground, and the PM makes the minimum callouts from it.'],
      pre: AP_OFF,
      memo: [],
      steps: [
        MASTER,
        Object.assign(TITLE('AUTO FLT', 'A/THR OFF'), { top: true }),
        N('-PFD BARO REF: STD ONLY'),
        Q('With both FCU channels lost, how is QNH flown on the approach?', 'On the standby altimeter, set to QNH', ['On the PFDs, set to QNH on the EFIS panel', 'On the radio altimeter only', 'Through the MCDU PERF page'],
          'The PFDs stay on STD. The PM makes the "hundred above" and "minimum" callouts from the standby altimeter, so no MDA is entered in the MCDU.')
      ],
      sts: { left: [['PFD BARO REF : STD ONLY', 'g'], ['CAT 1 ONLY', 'g']], inop: ['FCU 1+2', 'AP 1+2', 'A/THR', 'GPWS TERR'] },
      statusQ: Q('Why CAT 1 ONLY after FCU 1+2 FAULT?', 'Both autopilots and the autothrust are lost, so the approach is flown by hand', ['The ILS receivers are lost', 'The radio altimeters are lost', 'The PFDs are on STD'],
        'CAT 2 and 3 need the autopilot. GPWS TERR is also lost.')
    },

    'afl-dual-fmgc': {
      title: 'NAV GPWS TERR DET FAULT', name: 'DUAL FMGC FAILURE', sysWord: 'NAV', level: 3, tc: 'a', sd: null, phase: 'Cruise · FL350',
      brief: 'Dual FMGC failure in cruise. The autopilot and autothrust drop out, and the terrain functions that use the FMGC position are lost. There is no "FMGC" ECAM title: the E/WD shows what follows from it.',
      learn: ['The two FMGCs give the autopilot, flight directors, autothrust and the flight plan. With both lost, the aircraft is flown by hand with raw data.',
        'The terrain awareness (TERR) mode uses the FMGC position, so it is switched off.',
        'After the ECAM, both FMGCs may be recovered from the MCDU MENU (QRH), on each MCDU.'],
      pre: AP_OFF,
      memo: [],
      steps: [
        MASTER,
        A('GPWS TERR', 'OFF', GPWS_TERR, { hint: 'Overhead GPWS panel: TERR off.', why: 'Without a valid FMGC position, the terrain display and alerts could be wrong.' }),
        Q('Why is GPWS TERR switched off?', 'The terrain mode needs the FMGC position, which is lost', ['To stop nuisance stall warnings', 'Because the radio altimeters have failed', 'To silence the AP OFF warning'],
          'The basic GPWS modes using the radio altimeter still work; only the predictive terrain function is lost.'),
        TITLE('AUTO FLT', 'A/THR OFF'),
        A('THR LEVERS', 'MOVE', [THR1, THR2], { move: true, hint: 'Pedestal, thrust levers: move them out of the CL detent to the thrust needed.', why: 'Thrust is now set by hand.' }),
        Q('After the ECAM, how can the FMGCs be recovered?', 'From the MCDU MENU on each MCDU (QRH)', ['By pulling the FAC circuit breakers', 'With the FCU AP pushbuttons', 'They cannot be recovered in flight'],
          'The QRH reset is done from the MCDU MENU page, on both MCDUs for a dual failure.')
      ],
      sts: { left: [], inop: ['AP 1+2', 'A/THR', 'CAT 2', 'GPWS TERR'] },
      statusQ: Q('With both FMGCs lost, what landing capability is left?', 'CAT 1: both autopilots and the autothrust are lost', ['CAT 3 SINGLE', 'CAT 2', 'None: an ILS cannot be flown'],
        'CAT 2 is on the INOP list. The approach is flown by hand with raw data.')
    },

    // BRAKES and CAB PRESS: E/WD lines from ReadECAM's slides (displays only; questions and
    // notes are our own). No STATUS picture for either, so the drills end after CLR. 0.7.87.
    'brk-sys1': {
      title: 'BRAKES SYS 1 FAULT', sysWord: 'BRAKES', level: 2, sd: 'WHEEL', phase: 'Taxi',
      brief: 'Taxiing out, BSCU channel 1 fails. Channel 2 takes over the braking and steering; the crew stops and tries a reset of the BSCU (QRH).',
      learn: ['The BSCU (Brake and Steering Control Unit) has two channels. With one lost, the other controls normal braking, anti-skid and nose wheel steering.',
        'On the ground the QRH allows a BSCU reset: stop, set the parking brake, then A/SKID & N/W STRG OFF and back ON.',
        'While A/SKID & N/W STRG is OFF there is no nose wheel steering or anti-skid, and the brake pressure is limited (the ECAM asks for max 1000 PSI).'],
      setup: function (s) { s.onGround = true; s.alt = 0; s.phaseLabel = ''; },
      memo: [],
      steps: [
        MASTER,
        Q('With BSCU channel 1 lost, what still controls the brakes?', 'BSCU channel 2', ['The alternate brakes with the accumulator only', 'Nothing until the reset', 'The parking brake'],
          'The second channel takes over normal braking and steering. The reset tries to get channel 1 back.'),
        T('QRH reset: stop the aircraft and set the PARKING BRK ON (pedestal).', { ctl: PARK_BRK, pos: 'ON' },
          'Parking brake set, so the aircraft stays still while the steering and anti-skid are off.'),
        T('A/SKID & N/W STRG OFF (main panel, next to the autobrake).', { ctl: ASKID, pos: 'OFF' },
          'With it OFF there is no steering or anti-skid: the reset is only done stopped.'),
        T('A/SKID & N/W STRG back ON: the BSCU is reset.', { ctl: ASKID, pos: 'ON' }, 'The BSCU restarts. If the fault comes back, it stays with channel 2.'),
        Q('Why is the BSCU reset done only with the aircraft stopped and the parking brake on?', 'Steering and anti-skid are lost while the switch is OFF', ['The engines must be shut down for it', 'The parking brake powers the BSCU', 'It needs the autobrake set to MAX'],
          'Without nose wheel steering the aircraft could not be steered, and the brakes would work without anti-skid.')
      ],
      memoDone: [{ t: 'PARK BRK', c: 'g' }],
      sts: { left: [], inop: ['BRK SYS 1'] },
      statusQ: Q('If the reset does not work, can the aircraft still be dispatched with BRK SYS 1 inoperative?', 'Check the MEL: the other channel still gives normal braking', ['Never', 'Always, with no check', 'Only with the autobrake set to MAX'],
        'After a successful reset normal operation resumes; if not, the MEL decides.')
    },

    'press-sys12': {
      title: 'CAB PR SYS 1+2 FAULT', sysWord: 'CAB PR', level: 2, sd: 'PRESS', phase: 'Cruise · FL350',
      brief: 'In cruise, both cabin pressure controllers fail. The crew takes manual control of the outflow valve.',
      learn: ['Two cabin pressure controllers (CPC) work the outflow valve; one is active, the other on standby. With both lost, MODE SEL MAN gives direct control of the valve through its manual motor.',
        'MAN V/S CTL is spring-loaded: UP opens the valve (cabin climbs), DN closes it (cabin descends). The valve moves slowly in MAN.',
        'Aim to keep the cabin altitude below 8000 ft in cruise, the cabin V/S gentle (around 1000 ft/min or less), and the differential pressure at zero for landing.'],
      setup: function (s) { s.press.sys = ['fault', 'fault']; },
      lights: [PRESS_MODE],
      memo: [],
      steps: [
        MASTER,
        A('MODE SEL', 'MAN', PRESS_MODE, { fx: function (s) { s.press.mode = 'man'; }, hint: 'Overhead CABIN PRESS panel: MODE SEL to MAN (MAN lit).',
          why: 'MAN lit: the outflow valve now answers MAN V/S CTL. The PRESS page shows MAN.' }),
        Q('What does MODE SEL MAN do?', 'Gives the crew direct control of the outflow valve with MAN V/S CTL', ['Resets both controllers', 'Opens the outflow valve fully', 'Closes the packs'],
          'In MAN the third motor of the outflow valve is driven by the MAN V/S CTL switch.'),
        N('-MAN V/S CTL........AS RQRD'),
        Q('Holding MAN V/S CTL to DN does what to the cabin?', 'Closes the outflow valve, so the cabin descends', ['Opens the outflow valve, so the cabin descends', 'Closes the valve, so the cabin climbs', 'Lowers the landing elevation'],
          'Less air out means more pressure: the cabin altitude goes down. UP opens the valve and the cabin climbs. The valve is slow in MAN, so small inputs and patience.')
      ],
      sts: { left: [['MAN CAB PR CTL', 'a'], ['TGT V/S:CLIMB 500 FT/MIN', 'c'], ['        DESC 300 FT/MIN', 'c'], ['A/C FL        CAB ALT TGT', 'w'],
        ['  390           8000', 'c'], ['  350           7000', 'c'], ['  300           5500', 'c'], ['  250           3000', 'c'], [' <200              0', 'c'],
        ['  DURING FINAL APPR:', 'w'], ['-MAN V/S CTL....FULL UP', 'c']], inop: ['CAB PR 1+2'] },
      statusQ: Q('Why MAN V/S CTL FULL UP during the final approach?', 'To open the outflow valve fully, so the cabin is depressurised for landing', ['To pressurise the cabin for the go-around', 'To cool the avionics', 'To switch the controllers back on'],
        'The differential pressure must be zero at touchdown, or the doors could not be opened.')
    },

    // ELEC: E/WD, secondary pages and STATUS from ReadECAM's slides (displays only; questions
    // and notes are our own). 0.7.88.
    'elec-dc-ess': {
      title: 'ELEC DC ESS BUS FAULT', sysWord: 'ELEC', level: 3, tc: 'a', sd: 'ELEC', phase: 'Cruise · FL350',
      brief: 'In cruise, the DC ESS bus is lost. Many Captain-side and essential items go with it: VHF 1, both audio control panels, AP 1, FAC 1, the blue electric pump, one pressure controller and the hydraulic pressure indications.',
      learn: ['The DC ESS bus is normally fed from DC BAT bus. Losing it takes out items on the Captain side and some essential ones, while the aircraft keeps both engines\' generators.',
        'With ACP 1 and 2 lost, communication goes through ACP 3 (overhead AUDIO SWITCHING to CAPT 3 or F/O 3) and VHF 2 or 3. Many crews think they have lost all radios here when only the selections are wrong.',
        'The blue electric pump is lost (spoiler 3, slow slats); the other hydraulic systems work but their pressures show XX.'],
      pre: AP_OFF,
      setup: function (s) { s.elec.dcEss = false; s.hyd.xx = true; s.hyd.B.fail = true; s.hyd.B.p = 0; s.press.sys = ['fault', 'ok']; s.press.active = 1; },
      lights: [GPWS_SYS],
      memo: [{ t: '*CAB PRESS', c: 'a' }, { t: '*HYD', c: 'a' }, { t: '*F/CTL', c: 'a' }],
      steps: [
        MASTER,
        N('-VHF 2 OR 3...........USE'),
        Q('Why VHF 2 or 3?', 'VHF 1 is lost with the DC ESS bus', ['VHF 2 has the better range', 'VHF 3 is for data only', 'To keep VHF 1 free for the cabin'],
          'VHF 1 is powered through the essential buses. VHF 2 or 3 are used, through ACP 3 since ACP 1 and 2 are lost too.'),
        A('AUDIO SWTG', 'SELECT', AUDIO_SW, { pos: ['CAPT 3', 'F/O 3'], hint: 'Overhead AUDIO SWITCHING selector: CAPT 3 (or F/O 3).',
          why: 'That pilot\'s headset, microphone and PTT now go through ACP 3.' }),
        N('-BARO REF.............CHECK'),
        A('GPWS SYS', 'OFF', GPWS_SYS, { clears: true, hint: 'Overhead GPWS panel: SYS off.', why: 'The GPWS has lost its supply; switching it off stops false alerts.' })
      ].concat(ATHR_OFF('Autothrust is lost: thrust is now set by hand.').map(function (st) { return Object.assign({}, st, { top: false }); }), [
        Q('After AUDIO SWTG to CAPT 3, how does the Captain transmit?', 'Through ACP 3, with VHF 2 or 3 selected on it, or the sidestick PTT', ['Through ACP 1 as before', 'Only through the F/O\'s ACP 2', 'Only on the cabin interphone'],
          'ACP 3 normally only monitors. Select the VHF 2 or 3 transmission key and its receiver on it.')
      ]),
      seq: [
        { lines: [N('NAV GPWS FAULT', 'a', { word: 'NAV', boxed: true }), N('-GPWS SYS..............OFF'), N('FUEL L TK PUMP 1 LO PR', 'a', { word: 'FUEL' }), N('     R TK PUMP 1 LO PR', 'a')],
          memo: [{ t: '*CAB PRESS', c: 'a' }, { t: '*HYD', c: 'a' }, { t: '*F/CTL', c: 'a' }], sd: 'FUEL',
          text: 'Following alerts: GPWS FAULT (its action is already done) and the No 1 wing tank pumps.', note: 'DC ESS BUS FAULT cleared. The alerts that follow from it are shown.',
          q: Q('Why does -GPWS SYS OFF show again under NAV GPWS FAULT?', 'The ECAM cannot sense that it was done, so it shows it again', ['It must be pressed a second time', 'The first selection did not work', 'It is a different GPWS switch'],
            'Some actions are not monitored by the ECAM. Already done: check and clear.') },
        { lines: [], memo: [{ t: '*CAB PRESS', c: 'a' }, { t: '*HYD', c: 'a' }, { t: '*F/CTL', c: 'a' }], sd: 'PRESS',
          text: 'Secondary failure *CAB PRESS: the PRESS page shows SYS 1 lost. SYS 2 controls the cabin.', note: 'ECAM shows the CAB PRESS page for the secondary failure.' },
        { lines: [], memo: [{ t: '*HYD', c: 'a' }, { t: '*F/CTL', c: 'a' }], sd: 'HYD',
          text: 'Secondary failure *HYD: the blue electric pump is lost; the other pressures show XX.', note: 'ECAM shows the HYD page for the secondary failure.',
          q: Q('Green and yellow show XX. Are they lost?', 'No: their titles stay white, so they are above 1450 PSI', ['Yes: XX means no pressure', 'Only yellow is lost', 'It cannot be known'],
            'Only the pressure readout is lost. A white title and green lines still mean the system is pressurised.') },
        { lines: [], memo: [{ t: '*F/CTL', c: 'a' }], sd: 'F/CTL',
          text: 'Secondary failure *F/CTL: spoiler 3 is lost with blue; the hydraulic letters are missing.', note: 'ECAM shows the F/CTL page for the secondary failure.' },
        { lines: [], memo: [], sd: 'STS',
          sts: { left: [['AVOID ICING CONDITIONS', 'c'], ['.IF SEVERE ICE ACCRETION:', 'w'], [' MIN SPD.....VLS+10/G DOT', 'c'], [' MANEUVER WITH CARE', 'c'], ['LDG DIST PROC......APPLY', 'c'],
            ['ENG 1 APPR IDLE ONLY', 'g'], ['ENG 2 APPR IDLE ONLY', 'g'], ['BOTH PFD ON SAME FAC', 'g'], ['PACK 2 AT FIXED TEMP', 'g'], ['SLATS/FLAPS SLOW', 'g'], ['CAT 3 SINGLE ONLY', 'g']],
            inop: ['B HYD', 'SPLR 3', 'VHF 1', 'ACP 1+2', 'WING A.ICE', 'AP 1', 'A/THR', 'FCU 1', 'CAT 3 DUAL', 'FAC 1', 'L TK PUMP 1', 'R TK PUMP 1', 'AUTO BRK', 'ALTN BRK', 'REVERSER 2', 'ENG 2 START', 'CAB PR 1'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'Secondary failures reviewed. STATUS is shown.',
          q: Q('Why AVOID ICING CONDITIONS?', 'The wing anti-ice is lost', ['The engine anti-ice is lost', 'The probes are no longer heated', 'The windshield heat is lost'],
            'WING A.ICE is on the INOP list. If ice builds up anyway, fly at least VLS + 10 kt or green dot and manoeuvre with care.') }
      ]
    },

    // F/CTL: E/WD lines and STATUS from ReadECAM's slides (displays only; questions and notes
    // are our own). The single SEC STATUS pictures could not be read, so those drills end after CLR. 0.7.89.
    'fctl-elac1': {
      title: 'F/CTL ELAC 1 FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
      brief: 'In cruise, ELAC 1 fails. ELAC 2 takes over pitch and roll; the aircraft stays in normal law.',
      learn: ['The two ELACs (Elevator Aileron Computers) give normal law for pitch and roll. ELAC 1 is normally active for the elevators, ailerons and the stabilizer; ELAC 2 takes over when it fails.',
        'A reset is OFF then ON. Do not reset an ELAC if the aircraft made uncommanded manoeuvres.'],
      setup: function (s) { s.fctl.elac[0] = 'fault'; },
      lights: [ELAC1],
      memo: [],
      steps: [MASTER].concat(RESET_OFF('ELAC 1', ELAC1, 'Captain', 'The reset did not work: ELAC 1 is left off and ELAC 2 does everything.'), [
        Q('When must an ELAC not be reset?', 'After uncommanded manoeuvres', ['Above FL 250', 'With the autopilot engaged', 'Within 10 minutes of take-off'],
          'If the ELAC moved the controls on its own, a reset could bring the fault back. Leave it off.'),
        Q('With ELAC 1 off, which law applies?', 'Normal law, with ELAC 2', ['Alternate law', 'Direct law', 'Mechanical backup'],
          'One ELAC is enough for normal law. Only with both lost does the aircraft go to alternate law.')
      ]),
      sts: { left: [], inop: ['ELAC 1'] },
      statusQ: Q('What does the STATUS show after ELAC 1 FAULT?', 'Only ELAC 1 under INOP SYS', ['ALTN LAW : PROT LOST', 'MAX SPEED 320 KT', 'LDG DIST PROC APPLY'],
        'Nothing else is lost: ELAC 2 does the job, and all the protections remain.')
    },

    'fctl-elac12': {
      title: 'F/CTL ELAC 1 FAULT', name: 'F/CTL ELAC 1+2 FAULT', sysWord: 'F/CTL', level: 3, tc: 'a', sd: 'F/CTL', phase: 'Cruise · FL350',
      brief: 'In cruise, both ELACs fail. The autopilot drops out, pitch goes to alternate law through the SECs, and roll is on the spoilers only: both ailerons are lost.',
      learn: ['With both ELACs lost, the SECs control the elevators and stabilizer (alternate law) and roll is done by the spoilers alone; the ailerons go to their neutral position.',
        'Protections are lost; the maximum speed is 320 kt. The landing is made with FLAP 3, at VREF + 10 kt, in direct law once the gear is down.'],
      pre: AP_OFF,
      setup: function (s) { s.fctl.elac = ['fault', 'fault']; s.fctl.law = 'ALTN'; s.fctl.ail = false; },
      lights: [ELAC1, ELAC2],
      memo: [],
      steps: [MASTER].concat(RESET_OFF('ELAC 1', ELAC1, 'Captain', 'ELAC 1 left off.'), [
        N('ELAC 2 FAULT', 'a', { alert: true })
      ], RESET_OFF('ELAC 2', ELAC2, 'F/O', 'ELAC 2 left off: the SECs fly the aircraft in alternate law.'), [
        Q('With both ELACs lost, what gives roll control?', 'The spoilers only', ['The ailerons through the SECs', 'The rudder only', 'The ailerons in direct law'],
          'Both ailerons are lost. The SECs use the roll spoilers, so roll is a little less crisp.')
      ]),
      seq: [
        { lines: [N('F/CTL ALTN LAW', 'a', { word: 'F/CTL', boxed: true }), N('     (PROT LOST)', 'a'), N('MAX SPEED........320 KT')], memo: [], sd: 'F/CTL',
          text: 'F/CTL ALTN LAW: the F/CTL page shows both ELACs and both ailerons lost.', note: 'ELAC faults cleared. The next alert is F/CTL ALTN LAW.',
          q: Q('Why is the maximum speed 320 kt?', 'The high-speed protection is lost in alternate law', ['The ailerons are lost', 'The stabilizer is jammed', 'The autothrust is lost'],
            'Without protection, staying well below VMO keeps the aircraft away from an overspeed it can no longer prevent on its own.') },
        { lines: [], memo: [], sd: 'STS',
          sts: { left: [['MAX SPEED........320 KT', 'c'], ['APPR PROC:', 'w'], [' -FOR LDG.......USE FLAP 3', 'c'], ['APPR SPD: VREF + 10 KT', 'c'], ['LDG DIST PROC......APPLY', 'c'],
            ['ALTN LAW : PROT LOST', 'a'], ['WHEN L/G DN : DIRECT LAW', 'a'], ['CAT 1 ONLY', 'g']], inop: ['F/CTL PROT', 'L+R AIL', 'ELAC 1+2', 'AP 1+2'] },
          text: 'STATUS is shown. Review it with the other pilot.', note: 'STATUS is shown.',
          q: Q('Why FLAP 3 for landing?', 'With the ailerons lost, roll control is reduced, so the landing is made in CONF 3', ['FLAP FULL is lost with the ELACs', 'To keep the speed below 320 kt', 'To save fuel on the go-around'],
            'CONF 3 keeps more margin in roll and pitch for a direct-law landing. The approach speed is VREF + 10 kt.') }
      ]
    },

    'fctl-sec1': {
      title: 'F/CTL SEC 1 FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
      brief: 'In cruise, SEC 1 fails. The spoilers it drives are lost, and the speed brakes must not be used.',
      learn: ['The three SECs (Spoiler Elevator Computers) drive the spoilers and are the standby for the elevators and stabilizer.',
        'SEC 1 also sends the speed brake position to the FACs: with it lost, VLS would not be corrected for extended speed brakes, so they are not used.'],
      setup: function (s) { s.fctl.sec[0] = 'fault'; },
      lights: [SEC1],
      memo: [],
      steps: [MASTER].concat(RESET_OFF('SEC 1', SEC1, 'Captain', 'SEC 1 left off.'), [
        N('-SPD BRK.........DO NOT USE'),
        Q('Why DO NOT USE the speed brakes after SEC 1 FAULT?', 'VLS would not be corrected for extended speed brakes', ['The speed brake lever is jammed', 'The spoilers would extend only on one wing', 'The ELACs would go to alternate law'],
          'The speed brake position reaches the FACs through SEC 1. Without it the PFD VLS would be too low with speed brakes out.')
      ]),
      sts: { left: [['SPD BRK........DO NOT USE', 'c'], ['LDG DIST PROC......APPLY', 'c']], inop: ['SPLR 3+4', 'SEC 1'] },
      statusQ: Q('Which spoilers are lost with SEC 1?', 'Spoilers 3 and 4', ['Spoiler 5', 'Spoilers 1 and 2', 'All of them'],
        'SEC 1 drives spoilers 3 and 4, SEC 2 spoiler 5, SEC 3 spoilers 1 and 2. Fewer ground spoilers: apply the landing distance procedure.')
    },

    'fctl-sec2': {
      title: 'F/CTL SEC 2 FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
      brief: 'In cruise, SEC 2 fails. The spoilers it drives are lost; the others still work.',
      learn: ['Each SEC drives some of the spoilers. A single SEC fault costs only its own spoiler pairs; roll, speed brakes and ground spoilers still work with the others.'],
      setup: function (s) { s.fctl.sec[1] = 'fault'; },
      lights: [SEC2],
      memo: [],
      steps: [MASTER].concat(RESET_OFF('SEC 2', SEC2, 'F/O', 'SEC 2 left off.'), [
        Q('Why is a SEC reset worth trying?', 'A passing fault can clear, giving back its spoilers', ['It moves the ELACs to normal law', 'It is required before landing', 'It tests the FAULT light'],
          'If the FAULT light stays after the reset, the SEC is left off.')
      ]),
      sts: { left: [], inop: ['SPLR 5', 'SEC 2'] },
      statusQ: Q('Which spoiler is lost with SEC 2?', 'Spoiler 5', ['Spoilers 3 and 4', 'Spoilers 1 and 2', 'Spoiler 3'],
        'Losing only spoiler 5 has little effect, so there is no landing distance line on this STATUS.')
    },

    'fctl-sec3': {
      title: 'F/CTL SEC 3 FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
      brief: 'In cruise, SEC 3 fails. The spoilers it drives are lost; the others still work.',
      learn: ['Each SEC drives some of the spoilers. A single SEC fault costs only its own spoiler pairs.'],
      setup: function (s) { s.fctl.sec[2] = 'fault'; },
      lights: [SEC3],
      memo: [],
      steps: [MASTER].concat(RESET_OFF('SEC 3', SEC3, 'F/O', 'SEC 3 left off.'), [
        Q('Where is SEC 3 on the overhead?', 'On the F/O side FLT CTL panel, with ELAC 2 and SEC 2', ['On the Captain side, with ELAC 1', 'On the pedestal', 'On the maintenance panel'],
          'ELAC 1, SEC 1 and FAC 1 are on the Captain side; ELAC 2, SEC 2, SEC 3 and FAC 2 on the F/O side.')
      ]),
      sts: { left: [['LDG DIST PROC......APPLY', 'c']], inop: ['SPLR 1+2', 'SEC 3'] },
      statusQ: Q('Which spoilers are lost with SEC 3?', 'Spoilers 1 and 2', ['Spoilers 3 and 4', 'Spoiler 5', 'None'],
        'Two ground spoiler pairs less: the landing distance procedure applies.')
    },

    // ELEC EMER CONFIG and CAB PR EXCESS CAB ALT: E/WD order, memo and STATUS from the owner's
    // screenshots of ReadECAM (0.7.91); questions and notes are our own.
    'elec-emer': {
      title: 'ELEC EMER CONFIG', sysWord: 'ELEC', level: 3, sd: null, sdOff: true, phase: 'Cruise · FL350',
      brief: 'In cruise, both main AC buses are lost. The RAT deploys and the emergency generator powers the essential buses. The F/O loses their displays and the ECAM works on one screen: the SD is blank.',
      learn: ['ELEC EMER CONFIG: AC BUS 1 and 2 lost. The RAT drives the blue system and, through it, the emergency generator, which feeds AC ESS and DC ESS. Keep at least 140 kt so the RAT keeps working.',
        'The Captain flies (the F/O has no screens). Only the upper ECAM display works: a system page or STATUS is seen by pressing and holding its key on the ECAM control panel.',
        'Manual flight, alternate law, gravity fuel feeding, and a much longer landing distance: no reversers, two spoilers per wing, no anti-skid.'],
      pre: AP_OFF,
      setup: function (s) { s.elec.ac = [false, false]; s.elec.rat = true; s.fctl.law = 'ALTN'; },
      lights: [GEN1, GEN2],
      memo: [{ t: 'LAND ASAP', c: 'r' }, { t: 'F/CTL', c: 'a' }, { t: 'AUTO FLT', c: 'a' }],
      steps: [
        MASTER,
        N('MIN RAT SPEED.......140 KT'),
        A('GEN 1+2', 'OFF THEN ON', [GEN1, GEN2], { reset: true, sel: false, hint: 'Overhead ELEC panel: GEN 1 and GEN 2 OFF, then ON again.', why: 'Reset tried: both generators stay off line.' }),
        Q('Why MIN RAT SPEED 140 KT?', 'Below it the RAT may not turn fast enough to power the emergency generator', ['It is the maximum speed with the RAT out', 'The slats lock below it', 'It is the best glide speed'],
          'The RAT drives the blue system, and the emergency generator runs off blue. Too slow and the aircraft goes onto batteries.'),
        N('.IF UNSUCCESSFUL :', 'w'),
        A('BUS TIE', 'OFF', BUS_TIE, { hint: 'Overhead ELEC panel: BUS TIE OFF.', why: 'Each side separated, so each generator can try to come back on its own bus.' }),
        A('GEN 1+2', 'OFF THEN ON', [GEN1, GEN2], { reset: true, sel: false, hint: 'Overhead ELEC panel: GEN 1 and GEN 2 OFF, then ON again.', why: 'The second reset does not work either.' }),
        A('ENG MODE SEL', 'IGN', ENG_MODE, { pos: 'IGN', hint: 'Pedestal: ENG MODE selector to IGN/START.', why: 'Continuous ignition: the engines are now on gravity fuel feeding.' }),
        N('-VHF1/ATC1..........USE'),
        N('FUEL GRVTY FEED'),
        N('PROC:GRVTY FUEL FEEDING', 'w'),
        A('FAC 1', 'OFF THEN ON', FAC1, { reset: true, sel: false, hint: 'Overhead FLT CTL panel (Captain side): FAC 1 OFF, then ON again.', why: 'The FAC 1 reset gives back the rudder trim.' }),
        A('BUS TIE', 'ON', BUS_TIE, { sel: false, hint: 'Overhead ELEC panel: BUS TIE back to AUTO (OFF light out).', why: 'With the bus tie in AUTO the APU generator can take an available channel.' }),
        A('APU (IF AVAIL)', 'START', [APU_MASTER, APU_START], { hint: 'Overhead APU panel: MASTER SW ON, then START.', why: 'The APU starts after 45 s (it waits so as not to upset the emergency generator); on batteries only below FL 250.' }),
        A('BLOWER + EXTRACT', 'OVRD', [BLOWER, EXTRACT], { hint: 'Overhead VENTILATION panel: BLOWER and EXTRACT to OVRD.', why: 'The avionics are now cooled by air from the air conditioning, exhausted overboard.' }),
        Q('Why ENG MODE SEL IGN?', 'The engines are on gravity fuel feeding, so continuous ignition guards against a flame-out', ['To start the APU', 'To reset the generators', 'Because the FADECs are lost'],
          'With the fuel pumps lost, fuel reaches the engines by gravity and suction. Ignition is kept on as a safeguard.'),
        Object.assign(TITLE('F/CTL', 'ALTN LAW'), { clr: true }),
        N('     (PROT LOST)', 'a'),
        N('MAX SPEED........320 KT'),
        TITLE('AUTO FLT', 'A/THR OFF'),
        A('THR LEVERS', 'MOVE', [THR1, THR2], { move: true, hint: 'Pedestal, thrust levers: note the N1, then move them out of the CL detent to the thrust needed.', why: 'Thrust is now set by hand.' })
      ],
      seq: [
        { lines: [], memo: [{ t: 'LAND ASAP', c: 'r' }, { t: 'RAT OUT', c: 'g' }, { t: 'EMER GEN', c: 'g' }, { t: 'IGNITION', c: 'g' }, { t: 'ENG A.ICE', c: 'g' }], sd: 'STS',
          sts: { left: [['MIN RAT SPEED.....140 KT', 'c'], ['MAX SPEED.........320 KT', 'c'], ['MAX BRK PR........1000PSI', 'c'], ['FUEL GRVTY FEED', 'c'], ['AVOID NEGATIVE G FACTOR', 'c'], ['', 'c'],
            ['APPR PROC:', 'w'], [' -FOR LDG.....USE FLAP 3', 'c'], ['', 'c'], ['APPR SPD : VREF+10/140KT', 'c'], ['LDG DIST PROC......APPLY', 'c'], ['', 'c'],
            ['ALTN LAW : PROT LOST', 'g'], ['WHEN L/G DN : DIRECT LAW', 'g'], ['SLATS/FLAPS SLOW', 'g']],
            inop: ['F/CTL PROT', 'REVERSER 1+2', 'ADR 2+3', 'IR 2', 'RA 1+2', 'SPLR 1+2+5', 'ELAC 2', 'SEC 2+3', 'A/CALL OUT', 'AP 1+2', 'A/THR', 'FUEL PUMPS', 'ANTI SKID', 'N/W STRG', 'CAT 2'] },
          text: 'STATUS: in single-display operation it shows only while STS is held on the ECAM control panel. Review it with the other pilot.', note: 'All alerts cleared. STATUS is shown.',
          q: Q('Why AVOID NEGATIVE G FACTOR?', 'The engines are on gravity feeding, and negative g could stop the fuel reaching them', ['The RAT could stall', 'The emergency generator would trip', 'The slats could retract'],
            'Gravity feeding relies on fuel lying over the pump outlets. Pushing over can uncover them.') }
      ]
    },

    'press-excess-alt': {
      title: 'CAB PR EXCESS CAB ALT', sysWord: 'CAB PR', level: 3, sd: 'PRESS', phase: 'Cruise · FL350',
      brief: 'In cruise at FL350 the cabin altitude climbs fast and passes 9 550 ft: the cabin is depressurising. Oxygen masks on, then an emergency descent to FL 100 or the minimum safe altitude.',
      learn: ['CAB PR EXCESS CAB ALT comes on with the cabin altitude above 9 550 ft. Rely on the warning even if the PRESS page does not show it: another sensor may have triggered it.',
        'Memory items first: crew oxygen masks on, then the emergency descent (ALT knob turned down and pulled, HDG turned and pulled, speed brakes full). The PF then calls for the ECAM actions.',
        'The passenger masks drop by themselves at 14 000 ft cabin altitude; MASK MAN ON drops them if they have not.'],
      setup: function (s) { s.press.cabAlt = 15400; s.press.vs = 6350; s.press.dp = 3.6; },
      memo: [],
      memoDone: [{ t: 'SPEED BRK', c: 'g' }, { t: 'OXY PAX ON', c: 'g' }, { t: 'IGNITION', c: 'g' }],
      steps: [
        MASTER,
        N('-CREW OXY MASKS.......USE'),
        N('.EMER DESCENT:', 'w'),
        A('DESCENT', 'INITIATE', FCU_ALT, { opdes: true, hint: 'FCU: turn the ALT knob left to a lower altitude (FL 100 or MEA), then pull it (OP DES).',
          why: 'OP DES: the aircraft descends at idle thrust toward the selected altitude.' }),
        A('SPD BRK', 'FULL', SPD_BRK, { pos: 'FULL', hint: 'Pedestal: speed brake lever to FULL.', why: 'Full speed brakes give a descent of about 7 000 ft/min.' }),
        Q('At high altitude, why watch the speed while extending the speed brakes?', 'They raise VLS, and near it the AOA protection would retract them and disconnect the AP', ['They lower VMO', 'They lock the thrust', 'They raise the cabin altitude'],
          'Extend them smoothly and keep the speed well above VLS.'),
        N('SPD.....MAX/APPROPRIATE'),
        A('ENG MODE SEL', 'IGN', ENG_MODE, { pos: 'IGN', hint: 'Pedestal: ENG MODE selector to IGN/START.', why: 'Continuous ignition for the descent at idle.' }),
        N('-ATC.............NOTIFY'),
        N('-EMER DES (PA)...ANNOUNCE'),
        N('-XPDR 7700.......CONSIDER'),
        N('MAX FL.....100/MEA-MORA'),
        N('.IF CAB ALT>14000FT:', 'w'),
        A('PAX OXY MASKS', 'MAN ON', MASK_MAN, { press: true, hint: 'Overhead OXYGEN panel: MASK MAN ON (guarded: lift the guard, then press).',
          why: 'The passenger masks drop, in case they did not at 14 000 ft.' }),
        Q('How low does the emergency descent go?', 'FL 100, or the minimum safe altitude (MEA or MORA) if higher', ['FL 140', 'FL 200', '3 000 ft above the airport'],
          'At FL 100 everyone can breathe without oxygen. Over high ground the descent stops at the safe altitude.'),
        Object.assign(TITLE('CAB PR', 'LO DIFF PR'), { clr: true }),
        N('-EXPECT HI CAB RATE')
      ],
      sts: { left: [['MAX FL : 100/MEA-MORA', 'c']], inop: [] },
      statusQ: Q('What does CAB PR LO DIFF PR warn of?', 'The cabin and outside pressures are close, so the cabin will climb or descend fast with the aircraft', ['The outflow valve is fully closed', 'The packs have failed', 'The masks have run out of oxygen'],
        'With almost no pressure difference, the cabin rate follows the aircraft rate: expect a high cabin rate in the descent.')
    },

    // SEC 1+2 and SEC 1+3: E/WD and STATUS from the owner's simulator photos (0.7.91). For SEC 1+2
    // ReadECAM also lists AUTO BRK under INOP SYS; the owner's photo does not, and is followed.
    'fctl-sec12': {
      title: 'F/CTL SEC 1 FAULT', name: 'F/CTL SEC 1+2 FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
      brief: 'In cruise, SEC 1 and then SEC 2 fail. Spoilers 3, 4 and 5 are lost, the speed brakes must not be used, and reverser 1 is lost.',
      learn: ['Each SEC drives its own spoilers: SEC 1 spoilers 3 and 4, SEC 2 spoiler 5, SEC 3 spoilers 1 and 2.',
        'A reverser needs a thrust lever signal from at least one SEC: reverser 1 from SEC 1 or 2, so with both lost reverser 1 is lost.'],
      setup: function (s) { s.fctl.sec[0] = 'fault'; s.fctl.sec[1] = 'fault'; },
      lights: [SEC1, SEC2],
      memo: [],
      steps: [MASTER].concat(RESET_OFF('SEC 1', SEC1, 'Captain', 'SEC 1 left off.'), [
        N('-SPD BRK.........DO NOT USE'),
        TITLE('F/CTL', 'SEC 2 FAULT')
      ], RESET_OFF('SEC 2', SEC2, 'F/O', 'SEC 2 left off.'), [
        Q('Why is reverser 1 lost with SEC 1 and SEC 2?', 'It needs a thrust lever signal from SEC 1 or SEC 2', ['It is powered by the blue system', 'SEC 3 locks it', 'The ELACs inhibit it'],
          'Reverser 2 takes its signal from SEC 1 or SEC 3, so it still works.')
      ]),
      sts: { left: [['SPD BRK........DO NOT USE', 'c'], ['LDG DIST PROC......APPLY', 'c']], inop: ['SPLR 3+4+5', 'SEC 1+2', 'REVERSER 1'] },
      statusQ: Q('Why LDG DIST PROC APPLY?', 'Three spoiler pairs and reverser 1 are lost, so the landing roll is longer', ['The normal brakes are lost', 'The flaps are slow', 'The approach is flown in direct law'],
        'Only spoilers 1 and 2 and reverser 2 help the brakes stop the aircraft.')
    },

    'fctl-sec13': {
      title: 'F/CTL SEC 1 FAULT', name: 'F/CTL SEC 1+3 FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
      brief: 'In cruise, SEC 1 and then SEC 3 fail. Spoilers 1 to 4 are lost, the speed brakes are lost, and reverser 2 is lost.',
      learn: ['SEC 1 drives spoilers 3 and 4, SEC 3 spoilers 1 and 2: with both lost only spoiler 5 is left on each wing.',
        'Reverser 2 needs a thrust lever signal from SEC 1 or SEC 3, so with both lost reverser 2 is lost.'],
      setup: function (s) { s.fctl.sec[0] = 'fault'; s.fctl.sec[2] = 'fault'; },
      lights: [SEC1, SEC3],
      memo: [],
      steps: [MASTER].concat(RESET_OFF('SEC 1', SEC1, 'Captain', 'SEC 1 left off.'), [
        N('-SPD BRK.........DO NOT USE'),
        TITLE('F/CTL', 'SEC 3 FAULT')
      ], RESET_OFF('SEC 3', SEC3, 'F/O', 'SEC 3 left off.'), [
        Q('Which reverser is lost with SEC 1 and SEC 3?', 'Reverser 2', ['Reverser 1', 'Both', 'Neither'],
          'Reverser 2 takes its signal from SEC 1 or SEC 3. Reverser 1 still has SEC 2.')
      ]),
      sts: { left: [['SPD BRK........DO NOT USE', 'c'], ['LDG DIST PROC......APPLY', 'c']], inop: ['SPLR 1+2+3+4', 'SPD BRK', 'SEC 1+3', 'REVERSER 2'] },
      statusQ: Q('Which spoiler is left on each wing?', 'Spoiler 5', ['Spoiler 1', 'Spoilers 3 and 4', 'None'],
        'Only SEC 2 is left, and it drives spoiler 5. The speed brake function is lost (SPD BRK under INOP SYS).')
    }
  };

  // FCOM-13 BEGIN (F/CTL part 1: drills added from FCOM PRO-ABN-F_CTL, Nov 2021)
  var FLAPS_LVR = ['FLAPS', 'FLAPS', 1], GPWS_FLAP_MODE = ['GPWS', 'FLAP\nMODE', 1], GPWS_LDG_FLAP3 = ['GPWS', 'LDG\nFLAP 3', 1];
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL ALTN LAW; the cause is not part of the alert, so none is shown.
  DRILLS['fctl-altn-law'] = {
    title: 'F/CTL ALTN LAW', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
    brief: 'FCOM: The flight controls revert to alternate law. The protections are lost, the maximum speed is limited, and the landing will end in direct law.',
    learn: ['Alternate law keeps the stick-to-surface link in pitch and roll but loses the protections (except the load factor limit): the pilot must watch speed and angle of attack himself.',
      'The high-speed protection is gone, so the speed is held at 320 kt. With the gear down the controls change again, to direct law.'],
    setup: function (s) { s.fctl.law = 'ALTN'; },
    lights: [],
    memo: [],
    steps: [MASTER,
      N('     (PROT LOST)', 'a'),
      N('MAX SPEED.......320 KT'),
      Q('Why is the maximum speed 320 kt in alternate law?', 'The high-speed protection is lost, so the crew keeps clear of overspeed', ['The slats cannot be used', 'The engines are limited to CL', 'The autopilot cannot go faster'],
        'Without the protection the aircraft will not stop itself from going past VMO/MMO, so the limit is set well below it.'),
      Q('In alternate law, which protection is still active?', 'The load factor (manoeuvre) limit', ['The angle of attack protection', 'The high-speed protection', 'The bank angle protection'],
        'Only the manoeuvre protection remains; stall and overspeed are left to the crew, which is why a stall warning must be respected.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [['MAX SPEED........320 KT', 'c'], ['APPR PROC:', 'w'], [' -FOR LDG.......USE FLAP 3', 'c'], [' -GPWS LDG FLAP 3.......ON', 'c'], [' -APPR SPD.......VREF+10', 'c'], [' -LDG DIST PROC......APPLY', 'c'],
      ['WHEN L/G DN : DIRECT LAW', 'g'], ['ALTN LAW : PROT LOST', 'g']], inop: ['F/CTL PROT', 'STEEP APPR'] },
        text: 'STATUS is shown. Review it with the other pilot.', note: 'STATUS is shown.',
        task: T('STATUS: GPWS LDG FLAP 3 ON (overhead GPWS panel).', { ctl: GPWS_LDG_FLAP3, sel: true },
      'With CONF 3 as the landing configuration, the GPWS must be told, or its "too low flaps" alert would sound.'),
        q: Q('What happens when the landing gear is extended in alternate law?', 'The controls change to direct law in pitch and roll', ['The protections come back', 'The autothrust disengages', 'The flaps extend to FULL'],
      'In direct law the sidestick moves the surfaces directly and there is no automatic trim, so the pilot trims by hand.') }
    ]
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL DIRECT LAW
  DRILLS['fctl-direct-law'] = {
    title: 'F/CTL DIRECT LAW', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Approach · 3 000 ft',
    brief: 'FCOM: The flight controls are in direct law: the sidestick moves the surfaces directly, the protections are lost and the pitch trim is manual.',
    learn: ['In direct law the surface deflection follows the sidestick. The controls are powerful at speed, so inputs are small, and thrust changes are kept small.',
      'Automatic trim is inoperative: the PFD shows USE MAN PITCH TRIM in amber and the pilot trims with the wheels.'],
    setup: function (s) { s.fctl.law = 'DIRECT'; },
    lights: [],
    memo: [],
    steps: [MASTER,
      N('     (PROT LOST)', 'a'),
      N('MAX SPEED.......320/.77'),
      N('MAN PITCH TRIM......USE'),
      N('MANEUVER WITH CARE'),
      N('USE SPD BRK WITH CARE'),
      Q('Why is MAN PITCH TRIM required?', 'Automatic trim does not work in direct law', ['The stabilizer is jammed', 'The ELACs are being reset', 'The autopilot trims for the crew'],
        'Pitch trim is by hand: the pilot trims to keep the sidestick near neutral, and uses the PFD message as a reminder.'),
      Q('Why use the speed brakes with care at high Mach?', 'They can cause too strong a nose-up change', ['They need the green system', 'They lock the elevators', 'They disarm the ground spoilers'],
        'The sidestick commands in direct law are powerful and the speed brakes add a pitch change, so both are applied gently.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [['MAX SPEED........320/.77', 'c'], ['MANEUVER WITH CARE', 'c'], ['USE SPD BRK WITH CARE', 'c'], ['APPR PROC:', 'w'], [' -FOR LDG.......USE FLAPS 3', 'c'], [' -GPWS LDG FLAP 3.......ON', 'c'],
      [' -MAN PITCH TRIM.......USE', 'c'], [' -APPR SPD.......VREF+10', 'c'], [' -LDG DIST PROC......APPLY', 'c'], ['DIRECT LAW', 'g']], inop: ['F/CTL PROT', 'STEEP APPR'] },
        text: 'STATUS is shown. Review it with the other pilot.', note: 'STATUS is shown.',
        task: T('STATUS: GPWS LDG FLAP 3 ON (overhead GPWS panel).', { ctl: GPWS_LDG_FLAP3, sel: true },
      'The landing is made in CONF 3, so the GPWS flap-3 mode is selected to avoid a "too low flaps" alert.'),
        q: Q('Which approach speed does STATUS give?', 'VREF + 10', ['VREF + 5', 'VREF + 25', 'VREF only'],
      'The extra 10 kt gives margin with the protections lost and the flaps at 3.') }
    ]
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL AIL SERVO FAULT (crew awareness); the FCOM shows no STATUS lines
  DRILLS['fctl-ail-servo'] = {
    title: 'F/CTL AIL SERVO FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
    brief: 'FCOM: One servojack of an aileron, or an ELAC 1 rudder pedal transducer, is lost. The crew only has to be aware of it.',
    learn: ['Each aileron has two servojacks. Losing one leaves the aileron working on the other.',
      'The same alert also covers the loss of one or both rudder pedal transducers of ELAC 1.'],
    lights: [],
    memo: [],
    steps: [MASTER,
      Q('What does the alert mean?', 'One servojack of an aileron is lost, or an ELAC 1 pedal transducer', ['An aileron is jammed in neutral', 'ELAC 1 has failed completely', 'Both ailerons have lost their hydraulics'],
        'The crew just takes note: the other servojack still moves the aileron.')
    ]
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL ELAC 1(2) PITCH FAULT, one computer (crew awareness); STATUS/INOP lines still to come from the owner's screenshots
  DRILLS['fctl-elac1-pitch'] = {
    title: 'F/CTL ELAC 1 PITCH FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
    brief: 'FCOM: The pitch channel of ELAC 1 fails. ELAC 2 still gives pitch control and the crew has no action.',
    learn: ['Each ELAC has a pitch channel and a roll channel. Losing the pitch channel of one ELAC leaves the other ELAC to control the elevators and stabilizer.',
      'The aircraft stays in normal law.'],
    lights: [],
    memo: [],
    steps: [MASTER,
      Q('With one ELAC pitch channel lost, which law applies?', 'Normal law, using the other ELAC', ['Alternate law', 'Direct law', 'Mechanical back-up'],
        'The second ELAC provides the pitch normal law. Only when both pitch channels are lost does the aircraft go to alternate law.')
    ]
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL ELAC 1(2) PITCH FAULT, both computers; STATUS/INOP lines (layout unclear in the FCOM text) still to come from the owner's screenshots
  DRILLS['fctl-elac12-pitch'] = {
    title: 'F/CTL ELAC 1 PITCH FAULT', name: 'F/CTL ELAC 1+2 PITCH FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
    brief: 'FCOM: The pitch channels of both ELACs fail. Pitch normal law is lost and the aircraft goes to alternate law.',
    learn: ['With both pitch channels lost, the SECs take over the pitch control in alternate law.',
      'The protections are lost, so the speed is limited to 320 kt.'],
    setup: function (s) { s.fctl.elac = ['fault', 'fault']; s.fctl.law = 'ALTN'; },
    lights: [],
    memo: [],
    steps: [MASTER,
      N('ELAC 2 PITCH FAULT', 'a', { alert: true }),
      Q('What replaces pitch normal law when both ELAC pitch channels are lost?', 'Alternate law, with the SECs controlling pitch', ['Direct law at once', 'Normal law from the FACs', 'A reset of the SECs'],
        'The ELAC pitch normal law is lost and the alert refers the crew to F/CTL ALTN LAW.')
    ],
    seq: [
      { lines: [N('F/CTL ALTN LAW', 'a', { word: 'F/CTL', boxed: true }), N('     (PROT LOST)', 'a'), N('MAX SPEED........320 KT')], memo: [], sd: 'F/CTL',
        text: 'F/CTL ALTN LAW follows the pitch faults: note the protections lost and the maximum speed.', note: 'The next alert is F/CTL ALTN LAW.',
        q: Q('Why is the maximum speed 320 kt?', 'The high-speed protection is lost with alternate law', ['The slats are inoperative', 'The ELACs are overheating', 'The autothrust is locked'],
          'Without the protection the crew has to stay clear of overspeed by keeping the speed low.') }
    ]
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL ELEV SERVO FAULT (crew awareness); the placement of the two CAT 3 lines is read from the FCOM page layout
  DRILLS['fctl-elev-servo'] = {
    title: 'F/CTL ELEV SERVO FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
    brief: 'FCOM: One servojack of one elevator is lost. The crew has no action but must not use the speed brakes above VMO/MMO.',
    learn: ['Each elevator has two servojacks, so one servojack lost leaves the elevator working.',
      'Do not use the speed brakes above 350 kt / M 0.82: the extra pitch effect is not wanted with an elevator servo lost.'],
    lights: [],
    memo: [],
    steps: [MASTER,
      Q('Which speed brake limit does the FCOM give after an elevator servojack is lost?', 'None above 350 kt / M 0.82', ['None at all', 'None below 250 kt', 'Only at idle thrust'],
        'The limit equals VMO/MMO: the speed brakes are not used above the normal limit speed.')
    ],
    sts: { left: [['CAT 3 SINGLE ONLY', 'g']], inop: ['CAT 3 DUAL'] },
    statusQ: Q('Which autoland capability stays after this failure?', 'CAT 3 single', ['CAT 3 dual', 'None at all', 'CAT 2 only'],
      'The lost servojack takes away the redundancy needed for CAT 3 dual, but a single-channel autoland can still be made.')
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL FCDC 1(2) FAULT (crew awareness)
  DRILLS['fctl-fcdc1'] = {
    title: 'F/CTL FCDC 1 FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
    brief: 'FCOM: FCDC 1 fails. FCDC 2 keeps sending flight control data to the ECAM and the crew only needs to be aware.',
    learn: ['The two FCDCs (Flight Control Data Concentrators) collect data from the ELACs and SECs and send it to the ECAM and the other systems.'],
    lights: [],
    memo: [],
    steps: [MASTER,
      Q('What is the effect of losing one FCDC?', 'None on the controls: the other FCDC supplies the data', ['The controls go to alternate law', 'The F/CTL page is lost', 'The ELACs are lost'],
        'The FCDCs concentrate and send data, they do not control the surfaces, and two of them back each other up.')
    ],
    sts: { left: [], inop: ['FCDC 1'] },
    statusQ: Q('What does the STATUS show for this failure?', 'FCDC 1 under INOP SYS', ['MAX SPEED 320 KT', 'LDG DIST PROC APPLY', 'ALTN LAW: PROT LOST'],
      'Nothing else is lost.')
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL FCDC 1+2 FAULT
  DRILLS['fctl-fcdc12'] = {
    title: 'F/CTL FCDC 1+2 FAULT', sysWord: 'F/CTL', level: 2, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: Both FCDCs fail. The flight control data on the ECAM is lost, and the control laws stay normal. The crew monitors the overhead FLT CTL panel.',
    learn: ['With both FCDCs lost there are no F/CTL warnings on the ECAM and the F/CTL page is lost.',
      'The bank and pitch limits and the alpha speeds are no longer shown on the PFD. The stall warning may come as in alternate or direct law.'],
    lights: [],
    memo: [],
    steps: [MASTER,
      N('MONITOR F/CTL OVHD PNL'),
      Q('With both FCDCs lost, where does the crew look for flight control faults?', 'On the overhead FLT CTL panel', ['On the F/CTL page', 'On the PFD', 'On the ECAM control panel'],
        'The ECAM no longer gets the F/CTL warnings, so the FAULT lights on the overhead are the only warning.')
    ],
    sts: { left: [], inop: ['F/CTL INDICATIONS LOST', 'FCDC 1+2', 'STEEP APPR'] },
    statusQ: Q('Which control law is active after FCDC 1+2 FAULT?', 'Normal law', ['Alternate law', 'Direct law', 'Mechanical back-up'],
      'Only the indications are lost. The ELACs and SECs still control the surfaces.')
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL FLAP ATTACH SENSOR (crew awareness)
  DRILLS['fctl-flap-attach'] = {
    title: 'F/CTL FLAP ATTACH SENSOR', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
    brief: 'FCOM: The sensor that detects a flap attachment failure is lost. The crew only has to be aware.',
    learn: ['The flap attachment sensors detect a broken flap link. With one lost, that detection is no longer available for that flap.'],
    lights: [],
    memo: [],
    steps: [MASTER,
      Q('What has been lost?', 'The detection of a flap attachment failure', ['The flap motor', 'The flap lever signal', 'The slat position signal'],
        'The flaps are not affected; the system that would warn of a broken attachment is.')
    ]
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL FLAPS FAULT, flaps not locked (recycle fails); STATUS/INOP from the FCOM, colours and order to be checked against the owner's screenshots
  DRILLS['fctl-flaps-fault'] = {
    title: 'F/CTL FLAPS FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Approach · flaps 1',
    brief: 'FCOM: Both flap channels fail while the flaps are extended. The lever is recycled, and when that fails the landing is made with the flaps as they are.',
    learn: ['The flap channels are in the two SFCCs. Losing both, the flaps cannot be moved by the lever.',
      'With both channels lost the autopilot, autothrust and flight directors are lost, and each engine is limited to idle for the approach.'],
    lights: [],
    memo: [],
    steps: [MASTER,
      A('FLAPS LEVER', 'RECYCLE', FLAPS_LVR, { move: true, sel: false, hint: 'Pedestal: flaps lever back to the previous position and then to the wanted one.',
        why: 'The lever is moved back and then forward again to see if the flaps respond. They do not.' }),
      N('.IF UNSUCCESSFUL :', 'w'),
      N(' -LDG WITH FLAPS JAMMED (QRH)'),
      N('FUEL CONSUMPT INCRSD', 'c'),
      N('FMS PRED UNRELIABLE', 'c'),
      Q('Why is the flaps lever recycled?', 'To see if the flaps will answer a new selection', ['To reset the ELACs', 'To retract the slats', 'To free the wing tip brakes'],
        'A new selection may restart the flap movement. If it does not, the QRH landing with flaps jammed applies.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [['APPR PROC:', 'w'], [' -FOR LDG.......USE FLAP 3', 'c'], [' -GPWS FLAP MODE.......OFF', 'c'], [' -APPR SPD.......REFER TO QRH', 'c'], [' -LDG DIST PROC......APPLY', 'c'],
      ['FUEL CONSUMPT INCRSD', 'c'], ['FMS PRED UNRELIABLE', 'c'], ['ENG 1 APPR IDLE ONLY', 'g'], ['ENG 2 APPR IDLE ONLY', 'g']], inop: ['FLAPS', 'AP 1+2', 'A/THR', 'CAT 2', 'GLS AUTOLAND', 'STEEP APPR'] },
        text: 'STATUS is shown. Review it with the other pilot.', note: 'STATUS is shown.',
        task: T('STATUS: GPWS FLAP MODE OFF (overhead GPWS panel).', { ctl: GPWS_FLAP_MODE, sel: true },
      'With the flaps below position 3 the GPWS would give a "too low flaps" alert, so its flap mode is switched off.'),
        q: Q('What else is lost when both flap channels fault?', 'The autopilot, autothrust and both flight directors', ['The ailerons', 'The speed brakes', 'The nose wheel steering'],
      'The two channels together feed the flight guidance, so the approach is flown by hand with manual thrust.') }
    ]
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL FLAP LVR NOT ZERO (crew awareness)
  DRILLS['fctl-flap-lvr'] = {
    title: 'F/CTL FLAP LVR NOT ZERO', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Climb · FL230',
    brief: 'FCOM: The flap lever is not at zero above 22 000 ft. The crew has to be aware of it.',
    learn: ['Above 22 000 ft the flap lever should be at 0. The alert reminds the crew that it is still out of the 0 detent.'],
    lights: [],
    memo: [],
    steps: [MASTER,
      Q('When does this alert come up?', 'When the flap lever is not at 0 above 22 000 ft', ['When the flaps jam', 'When VFE is exceeded', 'When the slats are retracted'],
        'It depends only on the lever position and the altitude.')
    ]
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL FLAP SYS 1(2) FAULT, SYS 1 case
  DRILLS['fctl-flap-sys1'] = {
    title: 'F/CTL FLAP SYS 1 FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Approach · flaps 1',
    brief: 'FCOM: The flap channel of SFCC 1 fails. The flaps still work, more slowly, and the GPWS no longer gets the flap position.',
    learn: ['One flap channel lost: the other SFCC drives the flaps at half speed.',
      'With FLAP SYS 1 lost, the flap position signal to the GPWS is lost, so the GPWS flap mode is switched off.'],
    lights: [],
    memo: [],
    steps: [MASTER,
      Q('What does one SFCC flap channel lost do to the flaps?', 'They still extend but more slowly', ['They are locked', 'They go to FULL', 'They retract at once'],
        'FLAPS SLOW on STATUS reminds the crew of this.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [['APPR PROC:', 'w'], [' -GPWS FLAP MODE.......OFF', 'c'], ['ENG 1 APPR IDLE ONLY', 'g'], ['FLAPS SLOW', 'g']], inop: [] },
        text: 'STATUS is shown. Review it with the other pilot.', note: 'STATUS is shown.',
        task: T('STATUS: GPWS FLAP MODE OFF (overhead GPWS panel).', { ctl: GPWS_FLAP_MODE, sel: true },
      'The GPWS no longer receives the flap position, so its flap mode is switched off.'),
        q: Q('Why is GPWS FLAP MODE set to OFF?', 'The flap position signal to the GPWS is lost', ['The flaps are locked', 'The slats are jammed', 'The GPWS is failed'],
      'Without the signal the GPWS would give a false "too low flaps" alert.') }
    ]
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL GND SPLR 5 FAULT (crew awareness)
  DRILLS['fctl-gnd-splr5'] = {
    title: 'F/CTL GND SPLR 5 FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Approach · 3 000 ft',
    brief: 'FCOM: The ground spoiler function of SEC 2 is lost, so spoiler 5 will not deploy on the ground.',
    learn: ['Spoiler 5 on each wing is driven by SEC 2. The ground spoiler function of it is lost, so one pair fewer will help to stop the aircraft.'],
    lights: [],
    memo: [],
    steps: [MASTER,
      Q('Which computer drives spoiler 5?', 'SEC 2', ['SEC 1', 'SEC 3', 'ELAC 2'],
        'SEC 1 drives spoilers 3 and 4, SEC 3 spoilers 1 and 2.')
    ],
    sts: { left: [['LDG DIST PROC......APPLY', 'c']], inop: ['GND SPLR 5'] },
    statusQ: Q('Why does STATUS ask for LDG DIST PROC?', 'Fewer ground spoilers mean a longer landing roll', ['The autobrake is lost', 'The reversers are lost', 'The flaps are slow'],
      'Each spoiler pair adds drag and puts weight on the wheels.')
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL GND SPLR 1+2 / 3+4 FAULT, 1+2 case. GND SPLR FAULT not built: the FCOM gives only "GND SPLR (affected)" for its INOP list
  DRILLS['fctl-gnd-splr12'] = {
    title: 'F/CTL GND SPLR 1+2 FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Approach · 3 000 ft',
    brief: 'FCOM: The ground spoiler function of SEC 3 is lost, so spoilers 1 and 2 will not deploy on the ground.',
    learn: ['Spoilers 1 and 2 are driven by SEC 3 (3 and 4 by SEC 1). Their ground spoiler function is lost, so the landing distance increases.'],
    lights: [],
    memo: [],
    steps: [MASTER,
      Q('Which computer loses its ground spoiler function in GND SPLR 1+2 FAULT?', 'SEC 3', ['SEC 1', 'SEC 2', 'ELAC 1'],
        'In the 3+4 alert it is SEC 1.')
    ],
    sts: { left: [['LDG DIST PROC......APPLY', 'c']], inop: ['GND SPLR 1+2'] },
    statusQ: Q('What does the crew do for the landing?', 'Apply the landing distance procedure', ['Use CONF 3', 'Disarm the autobrake', 'Select the speed brake at touchdown'],
      'With fewer ground spoilers the stopping distance is longer.')
  };
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL GND SPLR NOT ARMED (crew awareness)
  DRILLS['fctl-gnd-splr-not-armed'] = {
    title: 'F/CTL GND SPLR NOT ARMED', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Approach · 1 500 ft',
    brief: 'FCOM: The ground spoilers are not armed before landing. The crew has to be aware.',
    learn: ['Ground spoilers are armed with the speed brake lever on the pedestal (ARM) before landing, so they extend when both main wheels touch down.'],
    lights: [],
    memo: [],
    steps: [MASTER,
      Q('When does GND SPLR NOT ARMED come up?', 'When the ground spoilers are not armed before landing', ['When the speed brakes are out', 'When the reversers are not armed', 'When the autobrake is off'],
        'The alert comes on the approach, so there is time to arm them.')
    ]
  };
  // FCOM-13 END
  // DRAFT DRILLS INSERT HERE: drafts written from general knowledge (not checked against the FCOM), one block each between DRAFT BEGIN and DRAFT END markers
  // DRAFT BEGIN brakes-released
  DRILLS['brakes-released'] = {
    title: 'BRAKES RELEASED', sysWord: 'BRAKES', level: 2, sd: 'WHEEL', phase: 'Taxi',
    brief: 'DRAFT (not checked against the FCOM): taxiing to the runway, BRAKES RELEASED appears on the E/WD. The brakes have let go when they should be holding, so the crew stops the aircraft and secures it with the parking brake.',
    learn: ['The alert says the brakes are released when the aircraft state says they should be applied; it is a ground alert that matters most near the start of a takeoff roll.',
      'The crew\'s first job is to be able to stop: use the brake pedals, then set the parking brake once stopped, and decide what to do before moving again.',
      'A wheel or brake failure can also take hydraulic lines with it, so check the WHEEL page for green, yellow and anti-skid indications.'],
    setup: function (s) { s.onGround = true; s.alt = 0; s.phaseLabel = ''; },
    memo: [],
    steps: [
      MASTER,
      Q('Which phase of flight makes BRAKES RELEASED most important?', 'The start of the takeoff roll, when the brakes are needed to stop on the runway', ['Cruise at high altitude', 'Descent through 10 000 ft', 'After engine shutdown at the gate'],
        'On the ground the brakes are the stopping system. Losing them at speed means a rejected takeoff with reduced braking, so the crew must be ready to stop.'),
      A('PARK BRK', 'ON', PARK_BRK, { pos: 'ON', hint: 'Pedestal, parking brake: set it ON once the aircraft is stopped.', why: 'The parking brake holds the aircraft still while the crew assesses the brakes.' }),
      Q('Why is the WHEEL page checked after this alert?', 'It shows brake and hydraulic states, so the crew sees what braking is left', ['It shows the cabin altitude', 'It resets the BSCU', 'It lists the ground spoiler positions only'],
        'The WHEEL page gives the brake pressure, anti-skid and alternate braking state, which decide whether the aircraft can move again.')
    ],
    sts: { left: [['MAINTENANCE ACTION REQUIRED', 'c']], inop: [] },
    statusQ: Q('Before the aircraft moves again after BRAKES RELEASED, what is needed?', 'The brakes must be checked and the cause found by maintenance', ['Nothing: the alert is only a reminder', 'Taxi on with the autobrake at MAX', 'Switch the A/SKID & N/W STRG off'],
      'Brakes that release unexpectedly are a safety issue; the aircraft is not moved until they are known to work.')
  };
  // DRAFT END brakes-released
  // DRAFT BEGIN brakes-bscu-ch-1-2-fault
  // In-flight, channel 2 variant of BRAKES BSCU CH 1(2) FAULT (the ground, channel 1 case is 'brk-sys1').
  // Reset rules from Safety First #32 (System Reset: Use with Caution); lines not checked against the FCOM.
  DRILLS['brakes-bscu-ch-1-2-fault'] = {
    title: 'BRAKES BSCU CH 2 FAULT', name: 'BRAKES BSCU CH 1(2) FAULT', sysWord: 'BRAKES', level: 2, sd: 'WHEEL', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): In cruise, BSCU channel 2 fails. Channel 1 is left in control of the normal brakes, anti-skid and nosewheel steering. The alert is found long before it matters, at landing.',
    learn: ['The BSCU has two channels. With one lost, the other still gives normal braking, anti-skid and nosewheel steering, so this is a caution with no immediate effect on the flight.',
      'The QRH System Reset table lets the crew reset the BSCU with the A/SKID & N/W STRG switch for this alert, in flight as well as on the ground. A reset for other brake alerts (such as AUTO BRK FAULT) is not allowed in flight.',
      'A reset is read and done from the QRH, never from memory, and it is reported to maintenance in the logbook whether or not it worked.'],
    setup: function (s) { s.phaseLabel = 'CRUISE'; },
    memo: [],
    steps: [
      MASTER,
      Q('What does the crew still have after BSCU channel 2 is lost?', 'Normal braking, anti-skid and steering through channel 1', ['Only the alternate brakes with accumulator pressure', 'Normal braking without anti-skid', 'No nosewheel steering until a reset'],
        'Each channel can run the whole system alone, so the loss of one only removes the redundancy.'),
      T('QRH reset in flight: A/SKID & N/W STRG OFF (main panel, by the autobrake).', { ctl: ASKID, pos: 'OFF' },
        'The table allows this reset for this alert. The BSCU is unpowered by it, so the brakes are not used while it is off.'),
      T('A/SKID & N/W STRG back to ON: the BSCU restarts.', { ctl: ASKID, pos: 'ON' },
        'If the alert comes back, it stays: do not repeat the reset.'),
      Q('Why may the A/SKID & N/W STRG reset be done here but not for BRAKES AUTO BRK FAULT in flight?', 'The reset table authorises it only for the BSCU CH and SYS alerts', ['AUTO BRK FAULT needs the autobrake set to OFF first', 'The reset only works above FL300', 'The alert is red, so every action is forbidden'],
        'A reset outside its listed alert can hide a worsening fault, as in the burst-tyre event described in Safety First #32.')
    ],
    sts: { left: [['LDG DIST PROC......APPLY', 'c']], inop: ['BRK SYS 2'] },
    statusQ: Q('After any reset, what must the crew do with it?', 'Report it to maintenance and enter it in the logbook', ['Nothing if the alert cleared', 'Repeat it before every landing', 'Tell ATC only'],
      'Every manual reset is recorded, successful or not, with the number of attempts, so maintenance can see a developing fault.')
  };
  // DRAFT END brakes-bscu-ch-1-2-fault
  // DRAFT BEGIN l-g-gear-uplock-fault
  DRILLS['l-g-gear-uplock-fault'] = {
    title: 'L/G GEAR UPLOCK FAULT', sysWord: 'L/G', level: 2, sd: 'WHEEL', phase: 'Climb · FL120', clr: true,
    brief: 'DRAFT (not checked against the FCOM): After takeoff, with the gear retracted, a main gear uplock hook fails to work correctly. The ECAM cautions the crew; nothing needs to be done on the panels.',
    learn: ['Each retracted gear is held up by a mechanical uplock hook. The landing gear control and interface units (LGCIUs) monitor the hooks and raise the caution when one is not in the position they expect.',
      'The gear itself is normally still retracted and the doors closed. The caution is mainly a warning that the gear may not come down as it should, or that the hook needs maintenance.',
      'Excess grease on an uplock hook is a known maintenance cause of this kind of fault, so a report to maintenance helps them find it.'],
    setup: function (s) { s.alt = 12000; },
    memo: [],
    steps: [
      MASTER,
      N('L/G GEAR UPLOCK FAULT', 'a', { word: 'L/G' }),
      Q('Which unit monitors the gear uplock hooks and raises this caution?', 'The LGCIUs', ['The BSCU', 'The FACs', 'The SECs'],
        'The LGCIUs read the gear and uplock position sensors. The BSCU only handles braking and steering.'),
      Q('What is the most useful thing to report to maintenance after landing?', 'Which gear raised the caution and when in the flight it appeared', ['Nothing, the caution is only advisory', 'Only the brake temperatures', 'The autopilot mode at the time'],
        'The fault is traced to one uplock, so knowing the gear and the phase of flight saves time on the ground.')
    ],
    sts: { left: [], inop: [] },
    statusQ: Q('When the gear is selected down for landing, what should the crew watch?', 'That the three gear indications show green down and locked', ['Only the autobrake light', 'The flap position', 'The cabin altitude'],
      'The uplock is held back for extension; the normal check is three green triangles on the gear indicator and the WHEEL page.')
  };
  // DRAFT END l-g-gear-uplock-fault
  // DRAFT BEGIN l-g-lgciu-1-2-fault
  DRILLS['l-g-lgciu-1-2-fault'] = {
    title: 'L/G LGCIU 2 FAULT', sysWord: 'L/G', level: 2, sd: 'WHEEL', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): In cruise, landing gear control unit 2 stops working. Unit 1 still runs the gear, so the alert needs no action, but the crew must know what is now reduced.',
    learn: ['Two landing gear control and interface units (LGCIU) read the gear and door sensors. Unit 1 serves the left triangles on the WHEEL page and unit 2 the right ones.',
      'The LGCIUs also give ground or flight status to other systems. Each side of the engine and thrust reverser chain takes its signal from its own unit.',
      'With one unit lost, the other keeps the gear working. The alert has no crew action; the gear can still be selected normally.',
      'The LGCIU switches between the two units each flight cycle, so a unit that failed may be the one in control on the next sector: report it in the log.'],
    steps: [
      MASTER,
      N('NO ACTION REQUIRED', 'w'),
      Q('What does the crew do for a single L/G LGCIU FAULT?', 'No ECAM action: note the status and carry on, the other unit runs the gear',
        ['Lower the gear by gravity extension', 'Land as soon as possible', 'Switch the landing gear control to the other unit by pulling the circuit breaker'],
        'One LGCIU is enough to control and monitor the gear. The alert informs the crew; it has no procedure, and the failed unit is listed on STATUS.'),
      Q('Which systems besides the gear read the LGCIUs?', 'Ground and flight status users such as the engine control and thrust reverser logic',
        ['Only the WHEEL page', 'Only the brakes', 'None: the gear is read directly by the SD'],
        'The LGCIUs give the compressed or uncompressed state of the main gear, which other computers use for ground or flight logic. Each side has its own chain.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'WHEEL', text: 'Look at the WHEEL page: the alert needs no action.', note: 'L/G LGCIU 2 FAULT cleared.',
        q: Q('A second LGCIU failure (L/G LGCIU 1+2 FAULT) would be much worse. What would it affect?', 'Gear indication and position logic, and the autoflight that relies on gear data on older aircraft',
          ['Only the cabin lighting', 'The flap lever only', 'Nothing: two units are never needed'],
          'With both units lost the gear information is gone for the systems that use it. Later aircraft add another gear data source so that the autopilot and autothrust stay available.') },
      { lines: [], memo: [], sd: 'STS', sts: { left: [], inop: ['LGCIU 2'] }, text: 'STATUS: only the failed unit is listed under INOP SYS.' }
    ]
  };
  // DRAFT END l-g-lgciu-1-2-fault
  // DRAFT BEGIN wheel-tire-damage-suspected
  var WHEEL_TIRE_DAMAGE_SUSPECTED_LEVER = ['LGLEVER', 'Landing gear lever', 1];
  DRILLS['wheel-tire-damage-suspected'] = {
    title: 'WHEEL TIRE DAMAGE SUSPECTED', sysWord: 'WHEEL', level: 2, sd: 'WHEEL', phase: 'Climb out · gear in transit',
    brief: 'DRAFT (not checked against the FCOM): Just after take-off a tyre is suspected of damage (a burst on the runway, reported by the tower). The gear lever is already UP.',
    learn: ['A burst or damaged tyre can break up and harm the gear bay, the brakes or hydraulic lines once the gear is raised and the wheels spin down in the bay.',
      'With a damaged tyre the gear is left extended: the crew does not raise it, or lowers it again, and the landing is planned with more distance and care.',
      'On the ground afterwards, the aircraft may be stopped on the runway: the crew keeps the aircraft straight with the rudder and uses the brakes with care.'],
    setup: function (s) { s.onGround = false; },
    memo: [],
    steps: [
      MASTER,
      Q('Why is the landing gear not left retracted after a suspected tyre damage?', 'Debris from the tyre could damage the bay or lines, and the tyre state cannot be checked',
        ['Because the gear cannot be raised with the weight on wheels', 'Because the tyre would burst from the cold', 'Because the brakes need hot air to work'],
        'A damaged tyre may come apart and hit the bay, the brakes and the lines. Keeping the gear down allows a check from outside and avoids a retracted gear with a damaged wheel.'),
      A('L/G LEVER', 'DOWN', WHEEL_TIRE_DAMAGE_SUSPECTED_LEVER, { pos: 'DOWN', hint: 'Main panel: gear lever to DOWN.', why: 'The gear is kept down so no damaged wheel enters the bay.' }),
      N('MAX SPEED...... 280/.67', 'c'),
      N('FOR LDG:', 'w'),
      N('-ATC.........ADVISE', 'c'),
      N('-LDG DIST....INCREASE', 'c'),
      Q('What does the crew do about the landing distance after a tyre failure?', 'Plan more distance, and use the rudder and brakes with care',
        ['Plan a shorter distance because of the lower weight', 'Use only the reversers to stop', 'Use no braking at all'],
        'A burst tyre reduces the braking and may pull the aircraft to the side: the landing distance is increased, and ATC is told so that the fire services can be sent.')
    ],
    sts: { left: [['MAX SPEED......280/.67', 'c'], ['LDG DIST.......INCREASE', 'c'], ['', 'c'], ['ATC.............ADVISE', 'c']], inop: [] },
    statusQ: Q('Who is told about the suspected tyre damage before landing?', 'ATC, so that the fire services can be ready',
      ['Nobody: it is only a note', 'The cabin crew only', 'Maintenance only, after landing'],
      'ATC is told so that emergency services wait at the runway. The aircraft is then inspected before taxiing.')
  };
  // DRAFT END wheel-tire-damage-suspected
  // DRAFT BEGIN adirs-system-overview
  var ADIRS_SYSTEM_OVERVIEW_IR3 = ['ADIRS', 'IR3', 1], ADIRS_SYSTEM_OVERVIEW_ATT = ['SWITCHING', 'ATT HDG', 1], ADIRS_SYSTEM_OVERVIEW_AIR = ['SWITCHING', 'AIR DATA', 1];
  DRILLS['adirs-system-overview'] = {
    title: 'ADIRS SYSTEM OVERVIEW', level: 1, sd: null, phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): A guided look at the air data and inertial reference system: the three units, their controls on the overhead panel and how the crew can swap in unit 3. Nothing fails.',
    learn: [
      'Three ADIRUs, each made of two parts: an ADR (air data: speed, altitude, angle of attack, temperature) and an IR (inertial: attitude, heading, position, ground speed). The two parts can fail and be switched off separately.',
      'Normal split: unit 1 feeds the Captain, unit 2 feeds the F/O, unit 3 is the spare. Switching panel selectors move one side onto unit 3 for attitude/heading and for air data independently.',
      'On the ground the IRs need an alignment of a few minutes with the position entered; the mode selector goes from OFF to NAV. ATT mode gives attitude and heading only, with heading set by hand.',
      'The IRs run on aircraft power, and on the battery if the normal supply is lost (ON BAT light). Vibrations or shocks can make an IR drift, so a rejected unit is not always a failed unit.'
    ],
    steps: [
      T('Open the overhead ADIRS panel.', { panel: 'ADIRS' },
        'Top row: IR 1, IR 3 and IR 2 pushbuttons. Below them the three mode selectors, and at the bottom the ADR 1, ADR 3 and ADR 2 pushbuttons. ON BAT is at the top.'),
      Q('Which part of an ADIRU gives attitude and heading?', 'The IR (inertial reference)', ['The ADR (air data)', 'The FMGC', 'The standby compass'],
        'The IR senses the aircraft motion and gives attitude, heading, position and ground speed. The ADR gives speed, altitude, angle of attack and temperature.'),
      T('Switch the IR 3 pushbutton OFF.', { ctl: ADIRS_SYSTEM_OVERVIEW_IR3, sel: true },
        'OFF lights white and the unit 3 inertial outputs are disconnected. Unit 3 is the spare, so nothing changes for either pilot.'),
      T('Switch the IR 3 pushbutton back to normal.', { ctl: ADIRS_SYSTEM_OVERVIEW_IR3, sel: false }, 'Back to the normal configuration with all three IRs in use.'),
      Q('What does the ATT position of an IR mode selector give?', 'Attitude and heading only, with heading entered by the crew', ['Full navigation data', 'Air data only', 'Nothing: it is the same as OFF'],
        'ATT is the fallback when the IR has lost its navigation function. Position and ground speed are gone, and the heading must be set by hand and checked against a compass.'),
      T('Open the SWITCHING panel on the pedestal.', { panel: 'SWITCHING' },
        'Left: the ATT HDG selector, then AIR DATA. CAPT 3 puts the Captain on unit 3, F/O 3 puts the F/O on unit 3.'),
      T('Set the ATT HDG selector to CAPT 3.', { ctl: ADIRS_SYSTEM_OVERVIEW_ATT, pos: 'CAPT 3' },
        'The Captain\'s PFD and ND now use IR 3 for attitude and heading. The F/O stays on IR 2. A message on the PFD shows the switching.'),
      T('Set ATT HDG back to NORM.', { ctl: ADIRS_SYSTEM_OVERVIEW_ATT, pos: 'NORM' }, 'NORM: IR 1 for the Captain, IR 2 for the F/O.'),
      Q('The AIR DATA selector is at F/O 3. Where does the Captain get air data?', 'Still from ADR 1', ['From ADR 3', 'From ADR 2', 'He has none'],
        'The selector moves only the named side. With F/O 3 the F/O takes ADR 3 and the Captain stays on ADR 1.'),
      Q('Why do the ADR and IR have separate pushbuttons?', 'One part can fail and be switched off while the other keeps working', ['They are powered from different buses only', 'The ADR is only used on the ground', 'They must always be switched together'],
        'An ADR fault does not take away the inertial data and the reverse is also true, so the crew can switch off only the faulty part and keep the rest of the unit.')
    ]
  };
  // DRAFT END adirs-system-overview
  // DRAFT BEGIN takeover-pb
  DRILLS['takeover-pb'] = {
    title: 'SIDESTICK TAKEOVER PB', level: 1, sd: null, phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): A guided look at the sidestick priority system: the takeover pushbutton, the priority lights on the glareshield and the DUAL INPUT alert. Nothing fails.',
    learn: [
      'The two sidesticks are not linked. If both pilots move them, the flight control computers add the two inputs together, up to the limit of one full stick deflection.',
      'Only one pilot flies at a time. To take control the other pilot says "I have control" and presses and holds the takeover pushbutton on the sidestick.',
      'While one pilot holds the pushbutton, the other sidestick is deactivated. Held for more than about 40 seconds, the priority latches until the other pilot presses theirs. Pressing it also disconnects the autopilot.'
    ],
    steps: [
      T('Open the Captain side console to see the sidestick and its red takeover pushbutton.', { panel: 'CONSL' },
        'The pushbutton is on top of the grip. A short press disconnects the autopilot; holding it takes priority over the other pilot.'),
      Q('What happens if both pilots move their sidesticks and nobody presses the takeover pushbutton?', 'The two inputs are added together and DUAL INPUT is announced', ['The Captain stick always overrides the F/O stick', 'The stick moved first has priority', 'Both sticks are ignored until the autopilot is engaged'],
        'The sticks are not coupled. Their signals add algebraically, which can give a full deflection, so a second pilot must take priority with the pushbutton rather than just move the stick.'),
      T('Open the Captain glareshield end to see the SIDE STICK PRIORITY lights.', { panel: 'GSL' },
        'Each pilot has a green light (CAPT or F/O) and a red arrow. They show who has priority and, when the other pilot has taken it, the arrow points at the pilot who has it.'),
      Q('Which actions should the pilot who wants to fly make?', 'Announce "I have control" and press and hold the takeover pushbutton', ['Move the stick firmly in the same direction as the other pilot', 'Press the pushbutton once and release it', 'Switch off the other pilot\'s flight control computer'],
        'Announcing the change avoids confusion, and holding the pushbutton deactivates the other stick so only one pilot commands the aircraft.'),
      Q('What does the green CAPT or F/O light mean?', 'That pilot has priority while the other stick is out of neutral', ['That pilot\'s autopilot is engaged', 'That pilot\'s display is the one in use', 'That pilot\'s stick has failed'],
        'The green light shows the side that has priority; the red arrow shows that the other side has taken it away. Both lights flash green with DUAL INPUT when both sticks move and nobody has priority.'),
      Q('The priority has been held for more than about 40 seconds. What now?', 'It stays latched until the other pilot presses their own pushbutton', ['It drops when the button is released', 'It passes to the Captain automatically', 'It is cancelled when the autopilot is engaged'],
        'The latch lets the pilot release the button and keep priority. The other pilot can take it back by pressing their pushbutton, so it should be handed back with a clear call.')
    ]
  };
  // DRAFT END takeover-pb
  // DRAFT BEGIN f-ctl-laws-overview
  DRILLS['f-ctl-laws-overview'] = {
    title: 'F/CTL LAWS OVERVIEW', level: 1, sd: null, phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): A guided look at the flight control laws: normal, alternate and direct, what each gives and takes away, and where the computers and the F/CTL page are. Nothing fails.',
    learn: [
      'Normal law is the working law: the sidestick commands a load factor in pitch, a roll rate in roll, and the protections (stall, overspeed, bank, pitch, load factor) are active.',
      'Alternate law keeps the same pitch handling as normal law within the normal envelope, but most protections are gone. Stall warning and the "PROT LOST" reminder on ECAM take their place. Roll may be direct, with the stick moving the ailerons.',
      'Direct law links stick to surface: no assistance, so the trim must be used by hand (USE MAN PITCH TRIM on the PFD). It is the law you meet in some deep failures, and when the gear is lowered after some alternate law failures.',
      'The laws are chosen by the computers (ELAC, SEC, FAC) and their data: losing them or the hydraulics, or losing air data or radio altimeters, makes the system step down. At altitude, fly gently and keep margin below the maximum altitude.'
    ],
    steps: [
      T('Press F/CTL on the ECAM control panel to show the flight control page.', { sd: 'F/CTL' },
        'The F/CTL page shows the spoilers, ailerons, elevators, stabilizer and rudder, with the hydraulic system powering each in green, blue or yellow, and the ELAC and SEC computers at the top.'),
      Q('In normal law, what does a sidestick pitch input command?', 'A load factor (g) demand, which the system holds when the stick is released', ['A fixed elevator position, like a conventional control column', 'A pitch rate that returns to zero when the stick is released', 'A speed target that the autothrust then holds'],
        'This gives a stable flight path with no need to trim. The aircraft keeps the same flight path when the stick is released.'),
      T('Open the overhead flight control computers panel (Captain side).', { panel: 'FLTCTL1' },
        'ELAC 1, SEC 1 and FAC 1 are here, each with an OFF and FAULT light. A First Officer side panel has ELAC 2, SEC 2, SEC 3 and FAC 2.'),
      Q('Which computers mainly decide the pitch and roll law the crew is flying?', 'The ELACs and SECs, with the FACs for yaw and the flight envelope', ['The FMGCs, which set the law from the flight plan', 'The ADIRS only, which send a law to the surfaces', 'The FCDCs, which command every surface'],
        'The ELACs give normal pitch and roll control and the SECs give back-up control and spoilers. If one pair is lost the other takes over; loss of all of a function makes the law degrade.'),
      Q('What do the protections look like in alternate law?', 'Most are lost; stall warning is there, and ECAM shows PROT LOST', ['All are kept; only the autopilot is lost', 'Only the overspeed protection is lost', 'Only bank angle protection remains, as the aircraft is held level'],
        'Without the angle-of-attack protection, the pilot has to react to the stall warning or buffet by releasing back pressure. Dynamic manoeuvres near the maximum altitude can reach it quickly.'),
      Q('What must the pilot do in direct law that normal law does for him?', 'Trim by hand to zero the stick force, following the USE MAN PITCH TRIM message', ['Nothing: the autotrim still works', 'Reset ELAC 1 and ELAC 2 together', 'Watch for the speed brake auto retraction only'],
        'Stick movement moves the surface directly, so any speed or thrust change needs a manual pitch trim input.'),
      Q('You are in alternate law and the gear is lowered. What can happen next?', 'In some failures the law changes to direct law (the PFD and ECAM tell you)', ['The law returns to normal law at once', 'The law stays alternate with no change at all', 'The autopilot re-engages by itself'],
        'This is why the F/CTL ALTN LAW alerts in the drills carry a "WHEN L/G DN: DIRECT LAW" line where it applies.'),
      Q('When flying high in a degraded law, what is a sensible habit?', 'Make smooth inputs and keep a margin below the maximum altitude', ['Make fast, large inputs to test the response', 'Climb to the maximum altitude to be safe', 'Use the autotrim to fix any pitch change'],
        'High-altitude degraded flight leaves little margin to the stall; abrupt manoeuvres lead to the stall warning quickly.')
    ]
  };
  // DRAFT END f-ctl-laws-overview
  // DRAFT BEGIN electrical-system-overview
  var ELECTRICAL_SYSTEM_OVERVIEW_ACESS = ['ELEC', 'AC ESS\nFEED', 1], ELECTRICAL_SYSTEM_OVERVIEW_BAT1 = ['ELEC', 'BAT 1', 1];
  DRILLS['electrical-system-overview'] = {
    title: 'ELECTRICAL SYSTEM OVERVIEW', level: 1, sd: null, phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): A guided look at the electrical system: the generators and buses, where the controls and the ELEC page are, and what backs up what. Nothing fails.',
    learn: [
      'Normal power: each engine drives an IDG and a generator (90 kVA each). GEN 1 feeds AC BUS 1 and GEN 2 feeds AC BUS 2. AC ESS is fed from AC BUS 1 (normal) or AC BUS 2 (ALTN).',
      'The bus tie joins the two sides: in AUTO, one generator can feed both AC buses. The APU generator or external power can replace an engine generator, and the priority is external power, then APU, then engine generators.',
      'Transformer rectifiers change AC into DC: TR 1 and TR 2 feed the DC buses, and TR 3 is a back-up. The ESS TR gives DC ESS from AC ESS. Two batteries sit on the DC BAT bus and the hot buses.',
      'If both main AC buses are lost in flight, the RAT drives the blue hydraulic system, which turns the emergency generator. It feeds AC ESS and DC ESS (ELEC EMER CONFIG). The static inverter makes AC ESS from the batteries when neither is available.'
    ],
    steps: [
      T('Press ELEC on the ECAM control panel to show the electrical page.', { sd: 'ELEC' },
        'The ELEC page shows the batteries, the two IDGs and generators, the AC and DC buses, the transformer rectifiers, and the APU and external power boxes. Green is normal, amber is a fault.'),
      Q('Which bus does GEN 1 normally feed?', 'AC BUS 1', ['AC ESS BUS', 'DC BUS 1', 'DC ESS BUS'],
        'A generator supplies its own AC bus. The transformer rectifier then makes DC for the DC bus on the same side.'),
      T('Open the overhead ELEC panel.', { panel: 'ELEC' },
        'The generator and IDG buttons are on the lower row, with the bus tie, the APU generator and external power between them. The batteries and AC ESS FEED are in the upper middle.'),
      T('Switch the AC ESS FEED to ALTN.', { ctl: ELECTRICAL_SYSTEM_OVERVIEW_ACESS, sel: true },
        'ALTN feeds the AC ESS bus from AC BUS 2 instead of AC BUS 1. It is the action for a loss of AC BUS 1.'),
      T('Switch the AC ESS FEED back to NORM.', { ctl: ELECTRICAL_SYSTEM_OVERVIEW_ACESS, sel: false }, 'Back to the normal configuration: AC ESS from AC BUS 1.'),
      Q('What does the bus tie do in AUTO?', 'It lets one generator feed both AC buses when the other side is lost', ['It keeps the batteries charged', 'It connects the RAT to the network', 'It transfers fuel between the tanks'],
        'The bus tie contactors close by themselves, so a single working source can supply AC BUS 1 and 2. OFF keeps the two sides apart.'),
      T('Switch BAT 1 OFF.', { ctl: ELECTRICAL_SYSTEM_OVERVIEW_BAT1, sel: true },
        'BAT 1 OFF disconnects the battery from the DC BAT bus. The battery keeps its link to the hot bus. The batteries are normally in AUTO, and a battery is switched off only in a procedure.'),
      T('Switch BAT 1 back to AUTO.', { ctl: ELECTRICAL_SYSTEM_OVERVIEW_BAT1, sel: false }, 'Back to the normal configuration.'),
      Q('Which source feeds AC ESS and DC ESS when both main AC buses are lost?', 'The emergency generator, driven by the RAT through the blue system', ['The APU generator, started automatically', 'The two batteries only, for the whole flight', 'External power'],
        'The RAT drives the blue pump, which turns the emergency generator. Before it is up to speed, and below the minimum RAT speed, the batteries and static inverter supply the essential loads.'),
      T('Open the EMER ELEC PWR panel.', { panel: 'EMERELEC' },
        'The guarded MAN ON button deploys the RAT and connects the emergency generator. It is used when the emergency configuration does not come up on its own.'),
      Q('What is the IDG disconnect button for?', 'To disconnect a faulty IDG from its engine; it cannot be reconnected in flight', ['To reset the generator after a trip', 'To disconnect the batteries', 'To start the APU generator'],
        'It is guarded, and held for no more than 3 seconds. After disconnection only maintenance on the ground can reconnect it.')
    ]
  };
  // DRAFT END electrical-system-overview
  // DRAFT BEGIN brakes-sys-overview
  DRILLS['brakes-sys-overview'] = {
    title: 'BRAKES SYS OVERVIEW', level: 1, sd: null, phase: 'Parked · engines running',
    brief: 'DRAFT (not checked against the FCOM): A guided look at the A320 braking system: normal, alternate and parking brake, and the controls and indications for them. Nothing fails.',
    learn: [
      'Normal braking is green hydraulic and is controlled by the BSCU (two channels). It gives anti-skid, autobrake and automatic switching to alternate if green is lost.',
      'Alternate braking is yellow hydraulic, with the brake accumulator as a back-up. Anti-skid still works in the alternate mode while the yellow system is pressurised; on the accumulator alone it does not.',
      'The A/SKID & N/W STRG switch is the one control for anti-skid and nose wheel steering: OFF removes both and sends braking to the alternate system, without anti-skid.',
      'The parking brake works from the yellow system and its accumulator. The BRAKES pressure indicator shows the accumulator and the left and right brake pressures.'
    ],
    steps: [
      T('Press WHEEL on the ECAM control panel to show the wheel page.', { sd: 'WHEEL' },
        'The WHEEL page shows the gear, brake temperatures and wheel speeds. Brake system lines (anti-skid, steering, normal and alternate brakes) appear in the centre only when something is lost.'),
      T('Open the landing gear and autobrake panel on the main panel.', { panel: 'AUTOBRK' },
        'The autobrake pushbuttons LO, MED and MAX, the brake fans and the A/SKID & N/W STRG switch are together here.'),
      Q('Which hydraulic system supplies normal braking?', 'Green', ['Yellow', 'Blue', 'Green and blue'],
        'Normal braking is green. Yellow supplies the alternate mode and the parking brake, with its accumulator as a back-up.'),
      T('Switch A/SKID & N/W STRG OFF.', { ctl: ASKID, pos: 'OFF' },
        'This is a deliberate loss of anti-skid and steering. Look at the WHEEL page: the centre lines show what is now lost and that braking has moved to the alternate system.'),
      T('Switch A/SKID & N/W STRG back ON.', { ctl: ASKID, pos: 'ON' }, 'Back to the normal configuration.'),
      Q('What happens to nose wheel steering when A/SKID & N/W STRG is set to OFF?', 'It is lost, and so is anti-skid', ['Only anti-skid is lost', 'Only steering is lost', 'Neither is affected, only the autobrake'],
        'One switch controls both. The crew then steers with the rudder at speed and with differential braking when slow.'),
      T('Open the parking brake handle on the pedestal.', { panel: 'PARKBRK' },
        'The handle is pulled and turned to set the parking brake. It uses yellow pressure, or the accumulator when the yellow system is not pressurised.'),
      Q('When is the LOSS OF BRAKING procedure applied?', 'Only in manual braking, when pressing the pedals gives no deceleration', ['Whenever the runway is wet or contaminated', 'Whenever the autobrake does not engage', 'As soon as a BRAKES SYS fault appears'],
        'The procedure forces the alternate mode without anti-skid and loses steering, so it is wrong to use it just because braking feels weak on a slippery runway. Check that the pedals really give nothing first.')
    ]
  };
  // DRAFT END brakes-sys-overview
  // DRAFT BEGIN fmgc-single-fault
  DRILLS['fmgc-single-fault'] = {
    title: 'AUTO FLT AP OFF', name: 'FMGC SINGLE FAULT', sysWord: 'AUTO FLT', level: 2, tc: 'r', sd: null, phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): In cruise, FMGC 1 fails while autopilot 1 is flying. The autopilot drops out. FMGC 2 is still working, so the trainee re-engages autopilot 2.',
    learn: ['Each FMGC drives its own flight director and autopilot. With one lost, the other FMGC runs the flight plan and guidance for both sides (single mode).',
      'The crew can fly with the remaining FMGC. Both PFDs and NDs are then fed through it, so there is less cross-checking.',
      'A single FMGC fault may be recovered from the MCDU MENU page, on the MCDU of the failed side (QRH).'],
    pre: AP_OFF,
    memo: [],
    steps: [
      MASTER,
      A('AP 2', 'ENGAGE', ['FCU', 'AP2', 1], { hint: 'Glareshield FCU: press AP2.', why: 'FMGC 2 is healthy, so its autopilot can take over the flight path.' }),
      Q('Why is autopilot 2 engaged after the failure?', 'FMGC 2 still works and can fly the aircraft alone', ['FMGC 1 will recover by itself once AP 2 is on', 'Only AP 2 is allowed in cruise', 'AP 2 resets FMGC 1'],
        'Each autopilot belongs to one FMGC. The healthy computer takes over guidance for both sides.'),
      Q('How is a single FMGC recovery tried?', 'From the MCDU MENU page, on the failed side (QRH)', ['By pulling its circuit breaker on the overhead', 'With the FCU AP pushbuttons', 'It cannot be tried in flight'],
        'Only if time allows and the flight conditions are stable; a dual failure needs this on both MCDUs.')
    ],
    sts: { left: [['CAT 3 SINGLE ONLY', 'g']], inop: ['CAT 3 DUAL', 'AP 1', 'FMGC 1'] },
    statusQ: Q('What landing capability is left with one FMGC?', 'CAT 3 SINGLE: only one autopilot remains', ['CAT 3 DUAL', 'CAT 1 only', 'No autoland at all'],
      'CAT 3 DUAL needs both autopilots, so it is on the INOP list.')
  };
  // DRAFT END fmgc-single-fault
  // DRAFT BEGIN fmgc-system-overview
  DRILLS['fmgc-system-overview'] = {
    title: 'FMGC SYSTEM OVERVIEW', level: 1, sd: null, phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): A guided look at the flight management and guidance system: the two FMGCs, the FCU, the FACs and the MCDUs, and what each one does. Nothing fails.',
    learn: [
      'Two flight management and guidance computers (FMGC 1 and 2) each combine a flight management part (route, performance, navigation) and a flight guidance part (autopilot, flight director and autothrust commands). Normally they work in dual mode: one is the master, and the other follows it.',
      'The crew talks to the FMGCs through the FCU (selected targets and engagement of AP, A/THR) and the two MCDUs (route, performance, data). Pushing a knob gives managed guidance, pulling it gives selected guidance.',
      'The FMGCs send their orders to the flight control computers. The two FACs compute rudder yaw damping, turn coordination, rudder travel limiting and the speed limits and characteristic speeds shown on the PFD. The ELACs and SECs move the surfaces.',
      'The FCU has two independent channels. If one FCU channel fails, the other still serves both sides of the cockpit. The FMGC and FCU failures are shown on the E/WD as AUTO FLT alerts.'
    ],
    steps: [
      T('Open the FCU (glareshield).', { panel: 'FCU' },
        'The FCU holds the speed, heading, altitude and vertical speed knobs, the AP1, AP2 and A/THR pushbuttons and the APPR and EXPED buttons. It is the pilots\' link to the autoflight modes.'),
      Q('What does pulling the ALT knob on the FCU do?', 'It arms an open climb or descent towards the selected altitude', ['It engages managed speed', 'It disconnects the autopilot', 'It sets the baro reference'],
        'Push on a knob selects managed guidance (the FMGC follows the flight plan), pull selects the pilot-selected target. Pulling ALT gives OPEN CLB or OPEN DES; pushing it gives a managed climb or descent that respects the constraints.'),
      T('Open the Captain MCDU 1.', { panel: 'MCDU1' },
        'The MCDU is where the route, the performance data and the navigation are entered. The pages are reached with the keys in the middle: F-PLN, RAD NAV, PERF, PROG, DIR and the others. Each MCDU is linked to one FMGC, but either one can be used for both through the MCDU MENU.'),
      Q('How are the two FMGCs normally operating?', 'Dual mode: one is master and the other follows it', ['Independent mode, each flying its own plan', 'Single mode, with the second one switched off', 'In alternation, changing every hour'],
        'In dual mode both computers hold the same data and the master sends the guidance orders. If a computer fails, the remaining one continues alone (single mode) and the crew can use either MCDU, after selecting the MCDU MENU.'),
      T('Open the overhead FLT CTL panel for the left side.', { panel: 'FLTCTL1' },
        'FAC 1 is on this panel, with ELAC 1 and SEC 1. FAC 2 is on the right-hand panel. The FACs are the flight augmentation computers: yaw damping, rudder travel limits and the PFD speed limits.'),
      Q('Which computers produce the autopilot and autothrust commands?', 'The FMGCs', ['The FACs', 'The ELACs', 'The FCU alone'],
        'The FMGCs compute the autopilot, flight director and autothrust commands. The FACs handle rudder functions and speed limits, and the FCU is the control panel, not a computer that flies the aircraft.'),
      T('Open the Captain EFIS panel.', { panel: 'EFISL' },
        'The EFIS panel chooses what the PFD and ND show: the flight director, the ND mode and range, the baro reference and the navigation aids. The ND mode, such as ARC, shows the flight plan the FMGC gives it.'),
      Q('On a single-FCU-channel failure, which statement is correct?', 'The other channel controls both sides of the cockpit', ['The autopilot is lost on that side only', 'The FMGC stops sending orders', 'Both channels shut down for safety'],
        'The FCU has two independent channels so that one failure does not stop the pilots from selecting targets. The loss of both is a different alert, and then the targets can only be set on the MCDU.')
    ]
  };
  // DRAFT END fmgc-system-overview
  // DRAFT BEGIN system-reset
  DRILLS['system-reset'] = {
    title: 'SYSTEM RESET', level: 1, sd: null, phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): A guided lesson on when a flight crew may reset a system and when it must not. Nothing fails; you look at the reset controls and answer questions on the rules.',
    learn: [
      'A system reset is switching a system off and on again to get back a lost function. It can be a pushbutton, a guarded switch or a circuit breaker.',
      'A reset is allowed in three cases only: a step in the ECAM or QRH procedure itself, an option after the ECAM actions if the QRH System Reset table lists it for that alert, and (on the ground only) after an electrical transient.',
      'No entry in the System Reset table means no reset. Some resets are for the ground only: they can run tests that move the flight controls or drop the control laws.',
      'Do it read and do, never from memory, with a crosscheck for a guarded switch or a circuit breaker, and report every reset to maintenance.'
    ],
    steps: [
      T('Open the overhead FLT CTL panel (left side).', { panel: 'FLTCTL1' },
        'ELAC 1, SEC 1 and FAC 1 can each be switched off and on. In flight this is done only when an ECAM procedure asks for it, because a computer reset can move surfaces or change the control law.'),
      Q('The ECAM shows a caution that has no reset line in its procedure. The crew wants to try a reset in flight. What do they do?', 'Check the QRH System Reset table, and do not reset if the alert is not listed', ['Switch the system off and on once, as it is harmless', 'Pull and push the circuit breaker, which is safer than a switch', 'Reset it from memory to save time'],
        'With no authorised reset for that alert, the crew must not attempt one. A quick reset can hide a worsening fault.'),
      T('Open the A/SKID & N/W STRG panel.', { panel: 'AUTOBRK' },
        'Switching A/SKID & N/W STRG off and on resets the BSCU. The QRH allows it in flight only for specific alerts, such as BRAKES SYS 1 FAULT or BSCU CH 1 FAULT, and not for AUTO BRK FAULT or A/SKID N/WS FAULT.'),
      Q('A crew cleared three brake alerts on one flight with the A/SKID & N/W STRG switch, and the main tyres later burst on landing. What was wrong?', 'The resets were not authorised for those alerts and hid a worsening brake fault', ['The switch must never be used on the ground', 'Three resets is the legal maximum for any alert', 'The brake system was not powered at the time'],
        'The resets cleared the alerts without curing the cause. They also stopped the BSCU seeing a tachometer fault, so it had no valid wheel speed on landing.'),
      Q('Why must a reset that is for the ground only never be done in flight?', 'It can run tests that move flight controls or drop the control laws', ['It would switch off the autopilot only', 'It takes too long to complete', 'It always needs maintenance staff'],
        'Some resets start functional tests, which can move the surfaces. A reset can also make the law revert, with the loss of protections.'),
      Q('After a reset, successful or not, what must the crew do?', 'Report it to maintenance and write it in the logbook with the number of attempts', ['Nothing, if the alert has cleared', 'Report it only when the reset failed', 'Pull the circuit breaker again to confirm'],
        'Every manual reset is reported, even a successful one, so maintenance can see a system that keeps needing resets.'),
      Q('On the ground an electrical transient has upset a system that is not in the QRH System Reset table. What may the crew do?', 'Apply the general ground guidelines in the QRH, with a crosscheck, and report it', ['Nothing at all: it is never allowed', 'Any reset, in flight too', 'Reset it only when an engine is running'],
        'For electrical transients on the A320 family on the ground, the QRH general guidelines allow a reset of a system that is not in the table. Ground only.')
    ]
  };
  // DRAFT END system-reset
  // DRAFT BEGIN predictive-windshear
  DRILLS['predictive-windshear'] = {
    title: 'PREDICTIVE WINDSHEAR', level: 1, sd: null, phase: 'Approach · 2 000 ft',
    brief: 'DRAFT (not checked against the FCOM): A guided look at the predictive windshear (PWS) function of the weather radar: how it is switched on, what it looks for, the alerts it gives and what the crew does. Nothing fails.',
    learn: [
      'The weather radar looks ahead for the wind change of a microburst, before the aircraft is in it. It is armed with the WXR/PWS selector on system 1 or 2, and it works by itself at low height: on takeoff and on approach.',
      'It scans a sector ahead of the nose out to a few miles. A hazard shows on the ND as a windshear symbol, and the PFD shows W/S AHEAD.',
      'Three levels of alert: an advisory when windshear is ahead but not yet on the track, a caution when it is near the flight path, and a warning (red) when it is on the path and close.',
      'The alerts are inhibited at high speed on takeoff and very close to the ground, so a late event is covered by the reactive windshear warning (SPEED, SPEED, SPEED, and WINDSHEAR) instead.'
    ],
    steps: [
      T('Open the pedestal WXR panel (weather radar and PWS).', { panel: 'WXR' },
        'The WXR/PWS selector in the middle of the panel chooses radar system 1, system 2 or OFF. With OFF, predictive windshear is lost as well.'),
      T('Set the WXR/PWS selector to OFF, as when parked.', { ctl: ['WXR', 'WXR/PWS', 1], pos: 'OFF' },
        'In the flows it is set OFF at the end of the flight, so the antenna does not transmit near people on the ground.'),
      T('Set the WXR/PWS selector to 1: the radar and PWS are armed.', { ctl: ['WXR', 'WXR/PWS', 1], pos: '1' },
        'It is set on before the runway for takeoff and kept on for the approach. Check it is on before a low-level phase in bad weather.'),
      Q('Where does the crew see a predictive windshear hazard?', 'W/S AHEAD on the PFD and a windshear symbol on the ND', ['A red message on the E/WD only', 'A white line on the FCU', 'Only an aural alert, nothing on the displays'],
        'The aural alert is backed up by the PFD message and by the symbol on the ND, which shows where the hazard lies relative to the nose.'),
      Q('You get a PWS warning on takeoff before V1. What does the crew do?', 'Reject the takeoff', ['Continue and retract the gear at once', 'Pull to the stop for a pitch-up and continue slowly', 'Reduce thrust to avoid overspeeding'],
        'Before V1 the aircraft can still stop, and flying into a windshear at takeoff speed is more dangerous. Choose to stop on the runway.'),
      Q('You get a PWS warning on takeoff after V1, or on the approach. What is the action?', 'Go to TOGA, follow the SRS or go-around guidance and keep the flight path', ['Reduce thrust to keep the speed down', 'Raise the flaps to gain speed', 'Continue and wait for the reactive warning'],
        'Full thrust at once, then fly the guidance with the autopilot off if needed. Do not change the configuration until clear of the windshear and the aircraft is climbing.'),
      Q('You get a PWS caution on the approach. What is the sensible choice?', 'Be ready to go around and think about delaying the approach', ['Ignore it: it is only for takeoff', 'Select the autobrake to MAX', 'Switch the WXR/PWS selector OFF'],
        'A caution says windshear may be near the track. A crew that is stable and ready, or that waits for it to pass, avoids flying into it.')
    ]
  };
  // DRAFT END predictive-windshear
  // DRAFT BEGIN volcanic-ash-encounter
  var VOLCANIC_ASH_ENCOUNTER_WING = ['ANTIICE', 'WING', 1], VOLCANIC_ASH_ENCOUNTER_E1 = ['ANTIICE', 'ENG 1', 1], VOLCANIC_ASH_ENCOUNTER_E2 = ['ANTIICE', 'ENG 2', 1];
  DRILLS['volcanic-ash-encounter'] = {
    title: 'VOLCANIC ASH ENCOUNTER', level: 1, sd: 'ENG', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): At night in cruise you see St Elmo\'s fire on the windshield, the landing lights show a glow, and a dusty, sulphur smell comes into the cabin. This is not an ECAM alert: it is a QRH procedure, flown from the crew\'s own recognition. The aim is to leave the ash cloud by the quickest way and to keep the engines running.',
    learn: [
      'Signs of ash: St Elmo\'s fire on the windshield and engines, a bright glow in the engine inlets, smoke or dust in the cabin with an acrid smell, and an ash or sulphur smell. Weather radar does not show ash.',
      'Ash can cause surge or flameout, rising EGT, loss or false airspeed from blocked probes, and a pressure window scratched until it is hard to see out.',
      'The best action is to leave the cloud by the shortest route, normally a turn back along the track you came in on, and to tell ATC at once.',
      'Reduce thrust to idle if the conditions allow it: less thrust means less ash passing through the hot section. Switch the engine and wing anti-ice on and use continuous ignition so a flameout can relight.'
    ],
    steps: [
      N('SIGNS: ST ELMO\'S FIRE, GLOW, ACRID SMELL', 'w'),
      A('A/THR', 'OFF', ['THR', 'Thrust lever 1', 1], { move: true, hint: 'Pedestal, thrust levers: disconnect the autothrust, then move the levers out of the CL detent.', why: 'Autothrust is off and the pilot sets thrust by hand, back towards idle if the situation allows.' }),
      N('THR LEVERS....REDUCE TO IDLE IF CONDITIONS PERMIT', 'c'),
      Q('Why is thrust reduced towards idle?', 'Less thrust sends less ash through the hot engine sections', ['It cools the cabin air', 'It stops the pitot probes blocking', 'It keeps the autothrust engaged'],
        'Ash melts in the combustor and sticks to the turbine, so a low thrust setting reduces the damage and the risk of surge. Idle must not be so low that a descent is not possible: keep the thrust that the situation needs.'),
      A('ENG MODE SEL', 'IGN', ENG_MODE, { pos: 'IGN', hint: 'Pedestal: ENG MODE selector to IGN/START.', why: 'Continuous ignition, so a flameout relights quickly.' }),
      A('ENG ANTI ICE', 'ON', [VOLCANIC_ASH_ENCOUNTER_E1, VOLCANIC_ASH_ENCOUNTER_E2], { hint: 'Overhead ANTI ICE panel: ENG 1 and ENG 2 ON.', why: 'Engine bleed air is taken, which raises the idle margin and helps against surge.' }),
      A('WING ANTI ICE', 'ON', VOLCANIC_ASH_ENCOUNTER_WING, { hint: 'Overhead ANTI ICE panel: WING ON.', why: 'The extra bleed load keeps the engines at a higher idle with more surge margin.' }),
      Q('Why is continuous ignition selected?', 'The engines are likely to flame out, so ignition is ready for a relight', ['It increases the thrust', 'It clears the ash from the compressor', 'It protects the autothrust'],
        'Ash can stop an engine without warning. With ignition already running, the relight is automatic once the engine has left the cloud.'),
      A('APU', 'START', [APU_MASTER, APU_START], { hint: 'Overhead APU panel: MASTER SW ON, then START.', why: 'The APU is a source of electrics and bleed air if both engines stop.' }),
      N('-OXY MASK (IF SMOKE OR FUMES)....USE', 'c'),
      N('-ATC...............NOTIFY', 'c'),
      N('TURN BACK, LEAVE THE CLOUD BY THE SHORTEST WAY', 'c'),
      Q('What is the best way to leave the ash cloud?', 'A turn back, usually a 180 degree turn, along the way you came in', ['Climb above the cloud', 'Continue and wait for a change', 'Fly over the highest terrain'],
        'The cloud is known to be behind you, and the radar cannot show where it ends. Climbing is slow and needs more thrust, which feeds more ash into the engines, so the shortest exit is a turn back when terrain allows it.'),
      Q('After leaving the ash, what should be monitored on the engines?', 'Their parameters, and run them for abnormal behaviour before landing', ['Only the fuel flow', 'Nothing, the damage appears on the ground', 'Only the oil quantity'],
        'Ash damage can appear later as high EGT, rising vibration or poor response. If an engine shows damage, treat it as a failure and shut it down. Land at the nearest suitable airport with the engines at idle if an engine misbehaves.')
    ],
    sts: { left: [['IF ENG DAMAGED OR FAILED:', 'w'], ['-AFFECTED ENG...........OFF', 'c'], ['LAND AT NEAREST SUITABLE AIRPORT', 'c']], inop: [] },
    statusQ: Q('Why is an engine shut down if it is damaged after the ash?', 'It may be damaged and could fail or catch fire', ['It saves fuel', 'The relight needs time', 'It cools the other engine'],
      'A damaged engine can surge or flame out and then fail to relight. Landing at the nearest suitable airport, with the engines used as little as the flight allows, is the safest course.')
  };
  // DRAFT END volcanic-ash-encounter
  // DRAFT BEGIN overweight-landing
  // Overweight landing: a QRH procedure, not an ECAM alert, so built as a lesson (level 1).
  // Sources: Safety First #26 (hard and overweight landing: limit the vertical speed, land
  // symmetrically, report it for inspection), #32 (turn-back after a failure may mean an
  // overweight landing), #40 (the captain may choose one when the situation is unmanageable).
  DRILLS['overweight-landing'] = {
    title: 'OVERWEIGHT LANDING', level: 1, sd: null, phase: 'Climb · return to departure',
    brief: 'DRAFT (not checked against the FCOM): After take-off a failure makes you return to the departure airport. The aircraft is above its maximum landing weight, so you prepare and fly an overweight landing.',
    learn: ['The A320 has no fuel jettison, so after a turn-back the weight comes down only by burning fuel or by landing overweight.',
      'An overweight landing is allowed when the safety of the flight needs it. It loads the gear and brakes more, so the crew keeps the touchdown soft and symmetrical and reports it afterwards.',
      'Time and fuel matter: if the situation is urgent, do not hold just to lose weight.'],
    steps: [
      Q('You must return soon after take-off and are above the maximum landing weight. What is the first decision?', 'Whether the failure allows time to burn fuel, or the landing must be made at once', ['Dump fuel with the jettison panel', 'Land only after the weight is below the limit, whatever the failure', 'Retract the gear to reduce drag'],
        'The A320 cannot jettison. If the problem allows it, holding burns off weight; if not, the captain lands overweight.'),
      T('Open the flaps lever (pedestal): it is moved to FULL for the landing, one detent at a time.', { panel: 'FLAPS' },
        'FULL gives the lowest approach speed and touchdown speed for the weight. Use the configuration the QRH or any failure calls for.'),
      Q('Why is the approach speed important at high weight?', 'The speed and the energy at touchdown grow with weight, so the brakes work harder', ['Overweight needs a lower speed to save the tyres', 'Weight does not change the speed', 'Only the flap setting sets the speed'],
        'VAPP rises with weight, and the extra kinetic energy goes into the brakes. Fly it accurately: no extra speed.'),
      Q('How should the brakes be used on a heavy landing?', 'Arm the autobrake or brake smoothly as the runway needs, accepting hot brakes', ['Avoid braking and rely on reverse only', 'Use MAX autobrake on every runway', 'Brake only at the end of the runway'],
        'More weight means more energy to absorb. Smooth, planned braking is better than late hard braking, and the brake temperature will be high afterwards.'),
      Q('Which touchdown is wanted in an overweight landing?', 'A soft, symmetrical touchdown with a low rate of descent', ['A firm one, to get the spoilers out sooner', 'A long float, to bleed speed', 'Touching down on one main gear first'],
        'The structure is loaded more at this weight. Limiting the sink rate and landing level avoids a hard landing.'),
      T('After landing, open the SD WHEEL page to check the brake temperatures.', { sd: 'WHEEL' },
        'Heavy braking heats the brakes. Check the temperatures and leave them to cool before a new take-off, and watch for tyre or brake problems.'),
      Q('What must the crew do after an overweight landing?', 'Make a logbook entry so the aircraft is inspected', ['Nothing, if the touchdown felt normal', 'Take off again at once to save time', 'Switch the autobrake off and press on'],
        'Maintenance uses the report and the landing data to decide the inspection needed before the next flight.')
    ]
  };
  // DRAFT END overweight-landing
  // DRAFT BEGIN emer-landing-all-eng-failure
  // Source: FCOM PRO-ABN-ENG (Nov 2021) ENG ALL ENGINES FAILURE (ECAM) and [QRH] ALL ENG FAIL, "relight cannot be attempted" and "forced landing anticipated"; the SD pages are not in the FCOM text
  var EMER_LANDING_ALL_ENG_FAILURE_M1 = ['ENGPED', 'ENG MASTER 1', 1], EMER_LANDING_ALL_ENG_FAILURE_M2 = ['ENGPED', 'ENG MASTER 2', 1];
  var EMER_LANDING_ALL_ENG_FAILURE_GEAR = ['LGLEVER', 'Landing gear lever', 1], EMER_LANDING_ALL_ENG_FAILURE_EMER = ['EMERELEC', 'MAN ON', 1];
  var EMER_LANDING_ALL_ENG_FAILURE_RAM = ['AIR', 'RAM AIR', 1], EMER_LANDING_ALL_ENG_FAILURE_ABLEED = ['AIR', 'APU\nBLEED', 1];
  DRILLS['emer-landing-all-eng-failure'] = {
    title: 'ENG ALL ENGINES FAILURE', name: 'EMER LANDING ALL ENG FAILURE', sysWord: 'ENG', level: 3, sd: 'ENG', phase: 'Cruise · FL240',
    brief: 'FCOM: both engines are out and the fuel check shows that a relight cannot be attempted. After the ECAM actions the crew flies the QRH forced-landing branch: glide at green dot, prepare the cabin, gear by gravity at CONF 2, then shut down at touchdown.',
    learn: ['"Relight cannot be attempted" covers no fuel left and engine damage. The aircraft is then a glider: green dot speed gives the longest glide, about 2.5 NM for each 1000 ft.',
      'Below 10 000 ft the cabin and cockpit are prepared, and RAM AIR is switched on so the aircraft depressurises fully and gets fresh air.',
      'For a forced landing the GPWS SYS and TERR are switched off to avoid nuisance warnings, and the approach is flown in CONF 2 at VAPP. The gear goes down by the gravity handcrank only then, because the flight controls revert to direct law when the gear extends.',
      'At touchdown the engine masters and the APU master go OFF; once stopped, the parking brake is set and the fire pushbuttons and agents are used before an evacuation.'],
    setup: function (s) { s.eng.forEach(function (e) { e.running = false; e.n1 = 14; e.n2 = 22; e.egt = 280; e.ff = 0; }); s.elec.ac = [false, false]; s.elec.rat = true; s.fctl.law = 'ALTN'; },
    lights: [GEN1, GEN2],
    memo: [{ t: 'LAND ASAP', c: 'r' }, { t: 'RAT OUT', c: 'g' }, { t: 'EMER GEN', c: 'g' }],
    steps: [
      MASTER,
      A('EMER ELEC PWR MAN ON', 'PRESS', EMER_LANDING_ALL_ENG_FAILURE_EMER, { press: true, hint: 'Overhead EMER ELEC PWR panel: MAN ON is guarded, lift the guard and press it.', why: 'It makes sure the RAT comes out and the emergency generator is connected.' }),
      N('OPT RELIGHT SPD....280/.77'),
      A('APU (BELOW FL 250)', 'START', [APU_MASTER, APU_START], { hint: 'Overhead APU panel: MASTER SW ON, then START.', why: 'The APU gives power and bleed air.' }),
      A('THR LEVERS', 'IDLE', [THR1, THR2], { pos: 'IDLE', hint: 'Pedestal, thrust levers: both back to IDLE.', why: 'Idle is the safe starting point for a relight, and the engines produce no thrust anyway.' }),
      A('FAC 1', 'OFF THEN ON', FAC1, { reset: true, sel: false, hint: 'Overhead FLT CTL panel: FAC 1 OFF, then ON again.', why: 'It restores the characteristic speeds on the PFD and the rudder trim.' }),
      N('GLDG DIST: 2NM/1000FT'),
      N('DIVERSION.....INITIATE'),
      N('ALL ENG FAIL PROC....APPLY'),
      Q('What is checked first in the paper procedure, to decide between relight and forced landing?', 'The fuel quantity', ['The oil temperature', 'The RAT speed', 'The cabin altitude'],
        'With no fuel, or with engine damage, a relight is pointless and the crew goes straight to the glide and the forced landing.'),
      T('QRH, below 10 000 ft: switch RAM AIR ON (overhead AIR COND panel).', { ctl: EMER_LANDING_ALL_ENG_FAILURE_RAM, sel: true },
        'It depressurises the aircraft fully and gives fresh air: there is cabin and cockpit ventilation only when the differential pressure is below 1 psi.'),
      T('Forced landing: GPWS SYS OFF (overhead GPWS panel).', { ctl: GPWS_SYS, sel: true }, 'It avoids nuisance warnings during the glide and landing.'),
      T('Forced landing: GPWS TERR OFF (overhead GPWS panel).', { ctl: GPWS_TERR, sel: true }, 'Same reason: the terrain warnings would be false alerts here.'),
      Q('Why is the gear extended only in CONF 2 and at VAPP?', 'The flight controls go to direct law at gear extension, so the aircraft must already be trimmed for the approach', ['The gear needs hydraulic pressure from the engines', 'The flaps cannot move with the gear down', 'The speed brakes would retract'],
        'The gear is lowered with the gravity handcrank, and the pitch trim is no longer available afterwards: that is why speed and configuration are settled first.'),
      T('When the gear is down and locked: L/G lever DOWN (main panel).', { ctl: EMER_LANDING_ALL_ENG_FAILURE_GEAR, pos: 'DOWN' }, 'The lever is selected after the gravity extension, as the QRH shows.'),
      T('At touchdown: ENG MASTER 1 OFF.', { ctl: EMER_LANDING_ALL_ENG_FAILURE_M1, pos: 'OFF' }, 'Fuel is cut in case of fire.'),
      T('At touchdown: ENG MASTER 2 OFF.', { ctl: EMER_LANDING_ALL_ENG_FAILURE_M2, pos: 'OFF' }, 'Same for engine 2.'),
      T('At touchdown: APU MASTER SW OFF.', { ctl: APU_MASTER, sel: false }, 'The APU is shut down too.'),
      T('When stopped: set the PARKING BRK ON (pedestal).', { ctl: PARK_BRK, pos: 'ON' }, 'Brakes are on accumulator only in this case: the parking brake holds the aircraft.'),
      T('If evacuation is required: lift the guard and press EVAC COMMAND (overhead EVAC panel).', { ctl: ['EVAC', 'COMMAND', 1], sel: true }, 'Make a short, precise announcement to order the evacuation as well.')
    ],
    sts: { left: [['MIN RAT SPEED.....140 KT', 'c'], ['MAX SPEED.......320/.77', 'c'], ['MAX BRK PR.......1000 PSI', 'c'], ['MANEUVER WITH CARE', 'c'], ['FUEL GRVTY FEED', 'c'], ['AVOID NEGATIVE G FACTOR', 'c'], ['', 'c'],
      [' -FOR LDG.....USE FLAP 2', 'c'], [' .WHEN CONF 2 AND VAPP:', 'w'], [' -L/G GRVTY EXTN....AS RQRD', 'c'], ['', 'c'],
      ['ALTN LAW : PROT LOST', 'g'], ['WHEN L/G DN : DIRECT LAW', 'g'], ['BRK Y ACCU PR ONLY', 'g'], ['SLATS SLOW', 'g'], ['FLS LIMITED TO F-APP + RAW', 'g']],
      inop: ['G+Y HYD', 'R AIL', 'IR 2+3', 'ELAC 2', 'YAW DAMPER', 'A/THR', 'F/CTL PROT', 'REVERSER 1+2', 'RA 1+2', 'SEC 2+3', 'A/CALL OUT', 'FUEL PUMPS', 'STABILIZER', 'ADR 2+3', 'SPLR 1+2+4+5', 'FLAPS', 'AP 1+2', 'ANTI SKID', 'N/W STEER', 'L/G RETRACT', 'AUTO BRK', 'CAB PR 1+2', 'CAT 2', 'PACK 1+2'] },
    statusQ: Q('How many full brake applications does the crew have for the landing?', 'Seven, on the yellow accumulator only', ['Unlimited, from the green system', 'One only', 'None: the aircraft stops on the spoilers'],
      'With green and yellow lost the brakes run from the accumulator: seven full applications, and no anti-skid, so the pressure is held at the 1000 psi limit.')
  };
  // DRAFT END emer-landing-all-eng-failure
  // DRAFT BEGIN emer-evac
  var EMER_EVAC_M1 = ['ENGPED', 'ENG MASTER 1', 1], EMER_EVAC_M2 = ['ENGPED', 'ENG MASTER 2', 1];
  var EMER_EVAC_CMD = ['EVAC', 'COMMAND', 1];
  DRILLS['emer-evac'] = {
    title: 'EMER EVAC', sysWord: 'EVAC', level: 1, sd: null, phase: 'On the ground · stopped',
    brief: 'DRAFT (not checked against the FCOM): The aircraft has stopped after a serious problem on the ground, such as fire or thick smoke, and the captain has decided to evacuate. Secure the aircraft, then start the evacuation. Nothing is shown on the E/WD: this is a QRH procedure.',
    learn: ['The order is stop, inform, assess, decide, secure, initiate. The captain decides; the first officer does the ECAM actions and the checklist.',
      'The aircraft is secured before the evacuation starts, so that no one leaves a door into a running engine or onto a pressurised fuselage.',
      'Cabin crew wait for the flight crew: the "ATTENTION CREW AT STATIONS" call tells them the cockpit is in control, and avoids an evacuation they start on their own.',
      'The ENG MASTER switches are used to stop the engines, not the fire pushbuttons alone: the fire pushbuttons are pressed afterwards to isolate the engines and APU.'],
    steps: [
      T('Press the parking brake ON (pedestal).', { ctl: PARK_BRK, pos: 'ON' },
        'The aircraft is stopped first. In case of fire, the captain also thinks about the wind, so the flames blow away from the fuselage.'),
      Q('What is said to the cabin crew once the aircraft has stopped, before the decision to evacuate?', 'Attention crew at stations: the cockpit is in control and assessing', ['Evacuate, evacuate', 'Cabin crew, prepare for landing', 'Cabin crew, normal operations'],
        'This call tells the cabin the pilots are able and working, which stops the cabin crew starting an evacuation themselves. ATC is told too.'),
      T('Show the CAB PRESS page on the SD (ECP) and check the cabin differential pressure.', { sd: 'PRESS' },
        'If manual pressurisation was used, residual pressure could stop or violently open a door. Differential pressure must be zero first.'),
      Q('Why is the cabin differential pressure checked before the evacuation?', 'Residual pressure could make a door open explosively or stay shut', ['To keep the packs running', 'To arm the slides', 'To close the outflow valve'],
        'With dP above zero the door is under load. The cabin crew also watch for a hissing noise or a stiff door handle.'),
      T('Set ENG MASTER 1 to OFF (pedestal).', { ctl: EMER_EVAC_M1, pos: 'OFF' }, 'Fuel to engine 1 is cut. The engine master switches come first so the engines spool down.'),
      T('Set ENG MASTER 2 to OFF.', { ctl: EMER_EVAC_M2, pos: 'OFF' }, 'Both engines are stopped before any door is opened.'),
      Q('Why must both engines be shut down with the ENG MASTER switches before the evacuation starts?', 'People leaving by the slides must not meet a running engine', ['The slides do not inflate with engines running', 'The doors cannot be opened with engines running', 'The EVAC horn needs the engines off'],
        'A running engine blows or ingests anything near it. Past events show passengers blown over by jet exhaust.'),
      T('Open the overhead FIRE panel: the ENG 1, ENG 2 and APU FIRE pushbuttons are pushed next (guards lifted).', { panel: 'FIRE' },
        'Pushing a fire pushbutton closes the fuel, hydraulic and bleed valves of that engine (or the APU feed) and arms the extinguisher squibs. Done after the masters, so every engine and the APU are isolated.'),
      T('Press EVAC COMMAND (guarded) on the overhead panel.', { ctl: EMER_EVAC_CMD, sel: true },
        'The evacuation alert sounds in the cabin and EVAC flashes. Make the PA call too: "Evacuate", or the passengers may mistake the alarm for a smoke alarm.'),
      Q('After EVAC COMMAND, what else is needed from the captain?', 'A PA announcement to evacuate', ['Nothing, the horn is enough', 'Switching the seat belt signs on', 'Calling the purser for permission'],
        'In one event the horn alone was taken for a smoke alarm and the passengers reacted late. Say it out loud as well.')
    ]
  };
  // DRAFT END emer-evac
  // DRAFT BEGIN cargo-smoke
  var CARGO_SMOKE_FWD = ['CARGO', 'FWD', 1], CARGO_SMOKE_DISCH = ['CARGO', 'DISCH', 1];
  DRILLS['cargo-smoke'] = {
    title: 'SMOKE FWD CARGO SMOKE', name: 'CARGO SMOKE', sysWord: 'SMOKE', level: 3, sd: 'COND', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): Cruise at FL350. The forward cargo compartment smoke detectors trigger. The red FWD SMOKE light comes on over the cargo panel and the COND page shows the compartment.',
    learn: ['Each compartment has detectors that alert the crew within about a minute of a fire starting.',
      'One extinguisher bottle serves both compartments: the crew chooses which one gets the agent.',
      'The agent only works while the compartment stays sealed, so its ventilation closes automatically when smoke is detected.',
      'Smoke detection can also be a false alarm, but the crew treats it as a real fire and lands at the nearest suitable airport.'],
    setup: function (s) { s.cargo.fwdSmoke = true; },
    lights: [CARGO_SMOKE_FWD],
    memo: [{ t: 'LAND ASAP', c: 'r' }],
    steps: [
      MASTER,
      N('CRG VENT: ISOL VALVES CLOSE AUTOMATICALLY', 'w'),
      Q('Why does the cargo ventilation close when smoke is detected?', 'So the agent stays in the compartment and air is not fed to the fire', ['To keep smoke out of the cockpit by cooling the hold', 'To cut electrical power to the cargo loading system', 'To pressurise the compartment'],
        'Both flows are stopped: outside air would dilute the extinguishing agent and feed the fire, and smoke could be carried into other areas.'),
      A('AGENT', 'DISCH', CARGO_SMOKE_DISCH, { press: true, hint: 'Overhead CARGO SMOKE panel: lift the guard of the forward DISCH pushbutton and press it.',
        fx: function (s) { s.cargo.agent = 'disch'; }, why: 'The bottle empties into the forward compartment. DISCH lights amber from the system.' }),
      Q('Why is a first discharge not the end of the matter?', 'The agent holds the fire back for a limited time, so the aircraft must still land soon', ['The bottle can be discharged again after ten minutes', 'The agent stops all smoke detection', 'The crew can now continue to the planned destination'],
        'The extinguishing agent suppresses rather than puts out the fire for good, which is why LAND ASAP stays in force.'),
      N('LAND ASAP', 'r'),
      N('CAUTION: AFTER LANDING, DO NOT OPEN CARGO DOORS UNTIL FIRE SERVICES ARE READY', 'w')
    ],
    seq: [
      { lines: [], memo: [{ t: 'LAND ASAP', c: 'r' }], sd: 'STS',
        sts: { left: [['LAND ASAP', 'r'], ['', 'c'], ['FWD CRG DOOR: KEEP CLOSED', 'c']], inop: ['FWD CRG VENT'] },
        text: 'STATUS is shown. Review it with the other pilot.', note: 'STATUS is shown.',
        q: Q('Is the smoke warning enough on its own to be sure there is a fire?', 'No, it could be false, but it is always treated as a fire', ['Yes, detectors are never wrong', 'Yes, but only if both compartments warn', 'No, so the crew waits for a second warning'],
          'Detectors can give false alarms, yet the crew cannot check the hold in flight, so they act as if the fire is real.') }
    ]
  };
  // DRAFT END cargo-smoke
  // DRAFT BEGIN smoke-fumes-avncs-smoke
  var SMOKE_CABFANS = ['VENT', 'CAB\nFANS', 1], SMOKE_GALY = ['ELEC', 'GALY & CAB', 1], SMOKE_RAM = ['AIR', 'RAM AIR', 1], SMOKE_MODE = ['CABPRESS', 'MODE SEL', 1];
  DRILLS['smoke-fumes-avncs-smoke'] = {
    title: 'SMOKE/FUMES/AVNCS SMOKE', level: 1, sd: null, phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): smoke or fumes are reported on the flight deck or in the cabin and the source is not clear. This is a QRH procedure, not an ECAM alert: work through the steps in order and divert.',
    learn: [
      'Protect the crew first: oxygen masks on at 100 %, smoke goggles if needed, and clear crew communication before anything else.',
      'If the source is obvious and can be put out, use the procedure for that source. If not, the aim is to find the source by isolating systems, while preparing to land.',
      'Fewer air sources feeding the cabin means less smoke spread: recirculation off, galley power off, and the avionics ventilation put into a smoke-removal setup.',
      'If the smoke does not stop, the cabin is depressurised on purpose and ram air is used to clear it, once the aircraft is low enough.'
    ],
    steps: [
      CARD('Protect the crew and divert', [
        ['First actions', ['Crew oxygen masks ON, 100 %. Smoke goggles on if needed.', 'Crew communication: establish with the cabin crew and between the pilots.', 'Apply any ECAM actions that appear, and look for an obvious source.']],
        ['Decide', ['If the source is obvious and can be isolated, use its own procedure.', 'If not, start a diversion now and tell ATC.']]
      ]),
      T('Switch the CAB FANS off (overhead VENTILATION panel).', { ctl: SMOKE_CABFANS, sel: true },
        'Recirculation fans move cabin air around. Off, they stop spreading smoke through the cabin.'),
      T('Switch the GALY & CAB pushbutton off (overhead ELEC panel).', { ctl: SMOKE_GALY, sel: true },
        'Cutting the galley and cabin loads removes one common electrical source of smoke.'),
      Q('Why is the source not hunted for at length before a diversion is started?', 'Smoke can get worse quickly, so landing is prepared while the source is sought', ['Because the ECAM always names the source', 'Because the autopilot must be off first', 'Because diverting needs ATC approval first'],
        'The crew works both at once: isolation steps are tried in turn while the aircraft heads for a suitable airport.'),
      T('Put the avionics EXTRACT pushbutton to OVRD (overhead VENTILATION panel).', { ctl: EXTRACT, sel: true },
        'In the smoke setup the extract fan pulls air out of the avionics bay and overboard instead of recirculating it.'),
      N('IF SMOKE PERSISTS: electrical isolation, then depressurise.', 'w'),
      T('Set the cabin pressure MODE SEL to MAN (overhead CABIN PRESS panel).', { ctl: SMOKE_MODE, sel: true },
        'In manual mode the crew controls the outflow valve with MAN V/S CTL (UP opens it), which lowers the cabin pressure to let smoke out.'),
      Q('What must be true before RAM AIR is switched on?', 'The cabin differential pressure is below about 1 psi', ['The landing gear is down', 'Both packs are running', 'The aircraft is above FL250'],
        'Ram air only flows in when the cabin is near outside pressure; the outflow valve is then opened so the cockpit and cabin air is replaced.'),
      T('Switch RAM AIR on (overhead AIR COND panel).', { ctl: SMOKE_RAM, sel: true },
        'Ram air flushes smoke out of the cabin, but only below about FL100 and with differential pressure below 1 psi.'),
      Q('Where should smoke or fumes be dealt with if the source cannot be found and the smoke continues?', 'By landing at the nearest suitable airport as soon as possible', ['By continuing to the destination at cruise level', 'By returning to the cruise level after the cabin clears', 'By waiting for the cabin crew to report back before deciding'],
        'Smoke that cannot be traced or removed is treated as an emergency: the crew keeps working the procedure while the aircraft descends and lands.')
    ]
  };
  // DRAFT END smoke-fumes-avncs-smoke
  // DRAFT BEGIN stabiliser-jam
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) [QRH] STABILIZER JAM (no ECAM alert, so a lesson with no MASTER)
  DRILLS['stabiliser-jam'] = {
    title: 'F/CTL STABILIZER JAM', level: 1, sd: 'F/CTL', phase: 'Cruise · FL350',
    brief: 'FCOM: The pitch trim wheel is jammed. The ELACs may not detect it, so normal law stays active and there is no ECAM warning: the crew uses the QRH procedure.',
    learn: ['The trimmable horizontal stabilizer is moved by the pitch trim wheel in back-up and by the ELACs and SECs normally. A jam may go unnoticed by the computers.',
      'The wheel may not be fully jammed: the force needed can be higher than for the pre-take-off setting, so the first step is to check it by hand.',
      'If the wheel can still be turned, the trim is used to bring the elevator back to zero. If not, the landing is made in FLAP 3, not FULL, to keep the handling qualities.'],
    lights: [],
    memo: [],
    steps: [
      N('AP.....................OFF'),
      N('MAN PITCH TRIM......CHECK'),
      Q('Why is there no ECAM alert for a stabilizer jam?', 'The ELACs may not detect a jammed pitch trim wheel, so normal law stays active', ['The jam only happens in alternate law', 'The alert is inhibited above FL 300', 'The SECs always clear it'],
        'The crew finds the jam by feel, so the procedure starts with the autopilot off and a check of the manual trim.'),
      N('.IF MAN PITCH TRIM AVAILABLE :', 'w'),
      N(' -TRIM FOR NEUTRAL ELEV'),
      Q('If the trim wheel still works, what is it used for?', 'To keep the elevator at its zero position, read on the F/CTL page', ['To keep the stabilizer at the take-off setting', 'To hold the speed constant', 'To keep the autopilot engaged'],
        'Trimming for a neutral elevator keeps the full elevator travel available both ways.'),
      N('.IF MAN PITCH TRIM NOT AVAILABLE :', 'w'),
      N(' -FOR LANDING: USE FLAP 3'),
      T('GPWS LDG FLAP 3 ON (overhead GPWS panel).', { ctl: ['GPWS', 'LDG\nFLAP 3', 1], sel: true },
        'With FLAP 3 as the landing configuration, the GPWS must be told, or it would give a "too low flaps" alert. Fly the landing as CAT 1 only.'),
      Q('Why not select FLAP FULL for the landing with a jammed stabilizer?', 'FULL would degrade the handling qualities', ['FULL is locked out after a jam', 'It would disarm the ground spoilers', 'The slats cannot reach FULL'],
        'With the stabilizer fixed, the pitch change from selecting the last flap setting is too much for the elevators alone.')
    ]
  };
  // DRAFT END stabiliser-jam
  // DRAFT BEGIN slats-or-flaps-jammed
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) F/CTL FLAPS FAULT/LOCKED (locked case) and [QRH] LANDING WITH SLATS OR FLAPS JAMMED for the questions. The FCOM gives only a reference for the MAX SPEED line, so its ECAM wording is to be checked against the owner's screenshots
  DRILLS['slats-or-flaps-jammed'] = {
    title: 'F/CTL FLAPS LOCKED', name: 'SLATS OR FLAPS JAMMED', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Approach · 4 000 ft',
    brief: 'FCOM: On the approach the flap wing tip brakes apply and the flaps stay where they were. FLAPS LOCKED comes up: the speed is limited for the next flap position and the landing is made in the stuck configuration.',
    learn: ['The flaps are locked when the wing tip brakes activate (or when the flaps are misaligned). The lever then no longer moves them.',
      'The speed limit is the VFE of the next flap position, taken from the table of the QRH for the slats and flaps actually extended.',
      'Landing with slats or flaps jammed: reduce speed to VFE NEXT - 5 kt, then select one more step and repeat, until the landing configuration is reached. Do not use the autopilot below 500 ft AGL.'],
    setup: function (s) { s.fctl.law = 'NORMAL'; },
    lights: [],
    memo: [],
    steps: [MASTER,
      N('WING TIP BRK ON OR ALIGNMENT FAULT', 'w'),
      N('MAX SPEED....REFER TO QRH'),
      Q('The flaps are locked at 1. Which speed limit applies?', 'The VFE of the next flap position', ['The VFE of the lever position only', 'VMO', 'Green dot'],
        'The speed limit is chosen for the flaps and slats really extended; the PFD VFE follows the lever, so it can differ.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'F/CTL',
        text: 'The F/CTL page shows the slat and flap position. Check it against the lever.', note: 'The flaps are locked. Review the speed and the approach with the other pilot.',
        q: Q('How is the landing configuration reached with the flaps jammed on the approach?', 'Slow to VFE NEXT - 5 kt, select one step, and repeat until landing configuration', ['Select FULL at once', 'Keep the speed at VFE', 'Retract everything and go around'],
          'Each step is selected only once the speed is below the limit for the next position. On final, decelerate to the calculated VAPP and do not use the autopilot below 500 ft AGL.') },
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [['APPR PROC:', 'w'], [' -FOR LDG.......USE FLAP 3', 'c'], [' -GPWS FLAP MODE.......OFF', 'c'], [' -APPR SPD.......REFER TO QRH', 'c'], [' -LDG DIST PROC......APPLY', 'c'],
          ['FUEL CONSUMPT INCRSD', 'c'], ['FMS PRED UNRELIABLE', 'c']], inop: ['FLAPS', 'CAT 2', 'GLS AUTOLAND', 'STEEP APPR'] },
        text: 'STATUS is shown. Review it with the other pilot.', note: 'STATUS is shown.',
        task: T('STATUS: GPWS FLAP MODE OFF (overhead GPWS panel, left side).', { ctl: ['GPWS', 'FLAP\nMODE', 1], sel: true },
          'With the flaps below position 3 the GPWS would sound "TOO LOW FLAPS" on the approach, so its flap mode is switched off.'),
        q: Q('Why does STATUS carry FUEL CONSUMPT INCRSD and FMS PRED UNRELIABLE?', 'Flaps extended raise the fuel flow, so the FMS predictions are no longer right', ['The tanks are unbalanced', 'The engines run in approach idle', 'The packs are on'],
          'The crew applies the fuel penalty factor from the QRH to the clean-configuration consumption.') }
    ]
  };
  // DRAFT END slats-or-flaps-jammed
  // DRAFT BEGIN rudder-jam
  // Source: FCOM PRO-ABN-F_CTL (Nov 2021) [QRH] RUDDER JAM (no ECAM alert, so a lesson with no MASTER)
  DRILLS['rudder-jam'] = {
    title: 'F/CTL RUDDER JAM', level: 1, sd: 'F/CTL', phase: 'Approach · 4 000 ft',
    brief: 'FCOM: The rudder is jammed. It shows as undue pedal movement in rolling manoeuvres, and the F/CTL page shows the rudder position. The crew plans a landing that limits the crosswind and keeps differential braking ready.',
    learn: ['The yaw damper orders can no longer reach a jammed rudder, so they are fed back to the pedals: that is why the pedals move on their own.',
      'The rudder is stuck to one side. A crosswind from that side is the worst case, so the landing is planned to avoid it.',
      'On the ground the pilot steers by differential braking and, below 70 kt, with the nosewheel steering handle. The autobrake would delay the differential braking, so it is not used.'],
    lights: [],
    memo: [],
    steps: [
      N('LDG DIST PROC......APPLY'),
      N('.FOR APPROACH :', 'w'),
      N(' -AVOID LDG WITH XWIND FROM THE'),
      N('  SIDE OF THE RUDDER DEFLECTION'),
      N(' -MAX XWIND FOR LDG: 15 KT'),
      N('AUTO BRK.........DO NOT USE'),
      N('FOR LANDING.....USE NORMAL CONF'),
      N('SPEED AND TRAJECTORY.STABILIZE ASAP'),
      Q('Why is the autobrake not used?', 'It would delay the use of differential braking in the landing roll', ['It would not arm with a jammed rudder', 'It needs the rudder for directional control', 'It disarms the ground spoilers'],
        'The pilot has to take over the braking at once to hold the runway centreline, so the autobrake is left off.'),
      N('.FOR LANDING :', 'w'),
      N(' -DIFFERENTIAL BRAKING.USE ASAP'),
      N(' -REVERSER: SYMMETRIC USE ONLY'),
      Q('What is the crosswind limit for landing with the rudder jammed?', '15 kt, and not from the side where the rudder is deflected', ['25 kt from either side', '10 kt from the deflected side only', '20 kt, with the autobrake on'],
        'A crosswind from the deflected side adds to the yaw that the stuck rudder already causes.'),
      Q('Why must the reversers be used symmetrically?', 'An asymmetric reverser adds yaw that the jammed rudder cannot cancel', ['One reverser is always locked', 'The rudder drives the reversers', 'It would trigger the autobrake'],
        'Use the nosewheel steering handle below 70 kt for directional control.')
    ]
  };
  // DRAFT END rudder-jam
  // DRAFT BEGIN elevator-faults
  DRILLS['elevator-faults'] = {
    title: 'F/CTL L ELEV FAULT', sysWord: 'F/CTL', level: 2, sd: 'F/CTL', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): In cruise, the left elevator is lost. The right elevator is enough to fly the aircraft in normal law, and the crew has no action on the E/WD.',
    learn: ['Each elevator is driven by two hydraulic systems: the left by blue and green, the right by yellow and blue. An elevator fault is a loss of that surface, not of a computer.',
      'The other elevator gives enough pitch control for normal flight. The aircraft keeps its normal law and protections, so there is no speed limit and no change to the landing procedure.',
      'Both elevators lost together is a much more serious case with a different procedure, and is not covered here.'],
    setup: function (s) { s.fctl.elev = ['fault', 'ok']; },
    lights: [],
    memo: [],
    steps: [MASTER,
      N('NO ACTION REQUIRED', 'w'),
      Q('What does a single elevator fault leave the crew with?', 'The other elevator, with normal law kept', ['Alternate law with a 320 kt speed limit', 'Direct law until landing', 'Pitch control by the stabilizer only'],
        'One elevator gives enough pitch authority. The flight control laws are decided by the computers, not by one surface, so nothing else changes.'),
      Q('Which two systems drive the left elevator?', 'Blue and green', ['Green and yellow', 'Yellow and blue', 'Green only'],
        'The left elevator uses blue and green, the right one yellow and blue. Each has a second system as a back-up for its own servo.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [], inop: ['L ELEV'] },
        text: 'STATUS is shown. Review it with the other pilot.', note: 'STATUS is shown.',
        q: Q('Why does STATUS show only L ELEV?', 'Nothing else is lost: the right elevator carries the pitch control', ['The ELACs are also lost', 'Both spoilers are inoperative', 'The stabilizer is jammed'],
          'The failure is confined to one surface. With no change of law and no limits, the only entry is the lost elevator.') }
    ]
  };
  // DRAFT END elevator-faults
  // DRAFT BEGIN rejected-takeoff
  var REJECTED_TAKEOFF_ABRK_MAX = ['AUTOBRK', 'MAX', 1];
  DRILLS['rejected-takeoff'] = {
    title: 'REJECTED TAKEOFF', level: 1, sd: null, phase: 'Take-off roll · 100 kt',
    setup: function (s) { s.onGround = true; s.alt = 0; s.phaseLabel = ''; },
    brief: 'DRAFT (not checked against the FCOM): The take-off roll is under way and something goes wrong. A guided look at when to stop, who decides, and what the crew do in the first seconds of a rejected take-off.',
    learn: [
      'The Captain decides. Whoever is PF at the moment of the decision, the Captain takes control and calls "STOP" when it is the Captain who rejects.',
      'Below about 100 kt many reasons are enough to stop. Above 100 kt and up to V1 the bar is high: stop for a major failure or a clear risk that the aircraft cannot fly (fire, engine failure, loss of directional control).',
      'Many ECAM alerts are inhibited from 80 kt until 400 ft after lift-off, so any alert that does appear in that window is serious. A T.O ACCELERATION DEGRADED warning is a reason to reject.',
      'After V1 the take-off is continued, because the aircraft can no longer be stopped on the runway with margin. Deal with the failure once the aircraft is safely climbing.',
      'Arming the MAX autobrake before take-off gives full braking by itself once the ground spoilers extend above 72 kt, while the crew steer with the rudder pedals.'
    ],
    steps: [
      T('Before take-off the autobrake is armed: press MAX on the autobrake panel (main panel).', { ctl: REJECTED_TAKEOFF_ABRK_MAX, sel: true },
        'MAX is the take-off setting. With it armed, braking starts at once when the ground spoilers extend if the take-off is rejected above 72 kt.'),
      Q('Who decides to reject the take-off?', 'The Captain, whoever is flying', ['The Pilot Flying only', 'The Pilot Monitoring, who calls it for the PF', 'ATC'],
        'The decision to stop belongs to the Captain. If the F/O is PF and the Captain rejects, the Captain calls "STOP" and takes the controls.'),
      Q('The crew meet a non-critical alert at 120 kt, before V1. What is the usual choice?', 'Continue, and deal with it after take-off', ['Reject at once, as for any alert', 'Reject only if the PM asks', 'Pull the thrust levers to idle and then decide'],
        'Between 100 kt and V1 a high-energy stop is itself risky, so it is kept for serious cases (fire, engine failure, loss of control, or an aircraft that cannot fly).'),
      N('Rejecting: PF (the Captain) calls "STOP", and takes control if needed.', 'w'),
      T('Thrust lever 1 to IDLE.', { ctl: THR1, pos: 'IDLE' }, 'Both levers go to idle together and at once. Autothrust disengages.'),
      T('Thrust lever 2 to IDLE.', { ctl: THR2, pos: 'IDLE' }, 'The ground spoilers extend with idle on both engines, and the autobrake starts if MAX is armed.'),
      T('Reverse thrust: thrust lever 1 to the reverse range.', { ctl: THR1, pos: 'MAX REV' }, 'Select maximum reverse on all engines, as the stopping distance needs. Reversers help at high speed and are no longer wanted below about 70 kt unless the stop needs them.'),
      T('Reverse thrust: thrust lever 2 to the reverse range.', { ctl: THR2, pos: 'MAX REV' }, 'A reverser that fails to open means the aircraft pulls to one side: use rudder and, if needed, differential braking.'),
      Q('If the autobrake is armed on MAX, what must the PF do with the brake pedals?', 'Monitor braking and press the pedals fully if the deceleration is not enough', ['Nothing: pedals must never be touched', 'Press them only below 20 kt', 'Release them so the autobrake can work'],
        'Pedal pressure above the autobrake level is allowed and, if the autobrake does not engage, the PF applies full manual braking immediately. The PF also keeps the centreline with rudder.'),
      Q('What does the PM call and monitor during the stop?', 'Spoilers, reverse green and deceleration, then tells ATC and the cabin', ['Only the airspeed, from V1 down to zero', 'Nothing until the aircraft has stopped', 'The ECAM actions of the failure that caused the stop'],
        'The PM checks that the spoilers are out, the reversers are green and the aircraft is slowing, calls any lack of deceleration, and then informs the tower.'),
      N('Once stopped: tell ATC, set the parking brake, think of the brake temperature and fire risk.', 'w'),
      T('Aircraft stopped: set the PARKING BRK ON (pedestal).', { ctl: PARK_BRK, pos: 'ON' },
        'After a high-energy stop the brakes are very hot: wheel fires and tyre deflation are possible. Keep the passengers seated, call the fire service, and decide on an evacuation with the cabin.'),
      Q('After a high-speed stop, what is the main concern for the hot brakes?', 'Fire and tyre deflation: keep people clear, call the fire service', ['They need to be cooled with the brake fans at once at the gate', 'They only matter for the next take-off', 'The anti-skid will reset them'],
        'Brake and wheel fires can develop several minutes after the stop. The fire service should be called early, and the passengers kept away from the gear until it is checked.')
    ]
  };
  // DRAFT END rejected-takeoff
  // DRAFT BEGIN thr-levers-management
  DRILLS['thr-levers-management'] = {
    title: 'THR LEVERS MANAGEMENT', level: 1, sd: 'ENG', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): A guided look at how the thrust levers work with the autothrust, and what each lever position means. Nothing fails.',
    learn: ['With the autothrust active, the thrust levers stay in a detent (CL in flight on both engines) and the A/THR sets thrust anywhere from idle up to that detent.',
      'Moving a lever out of its detent, or to IDLE, takes thrust control back from the autothrust for that range; the instinctive disconnect pushbutton on the lever switches the A/THR off.',
      'After an A/THR disconnection or failure, thrust may be frozen at its last value (THR LK) until the levers are moved: the ECAM then asks the crew to move them.',
      'On the approach the levers go to IDLE by touchdown at the latest: that is what arms the ground spoilers and ends the autothrust speed target.'],
    steps: [
      T('Open the thrust levers on the pedestal.', { panel: 'THR' },
        'The levers have detents: TO GA, FLX MCT, CL, IDLE, then reverse idle and max reverse behind the latch. The A/THR bands show the range the autothrust works in.'),
      Q('In cruise with the A/THR active, where do the thrust levers normally sit?', 'In the CL detent', ['In the FLX MCT detent', 'At IDLE', 'Anywhere, thrust follows the lever position'],
        'The A/THR works up to the lever position: CL is the maximum it may command in normal flight, and the autothrust picks the actual thrust.'),
      T('Move thrust lever 1 to IDLE.', { ctl: THR1, pos: 'IDLE' },
        'Retarding a lever to IDLE sets that engine to idle thrust, as is done for the flare and landing.'),
      Q('Thrust levers are left in CL during a flare. What is the effect on thrust?', 'The autothrust still targets the approach speed, so thrust may stay above idle', ['Thrust goes to idle by itself at 20 ft', 'The A/THR disconnects at touchdown', 'The ground spoilers extend anyway'],
        'The 20 ft RETARD call is only a reminder. The A/THR only lets go when the levers reach IDLE, and the ground spoilers need the levers at or near idle.'),
      T('Move thrust lever 2 to IDLE as well.', { ctl: THR2, pos: 'IDLE' },
        'Both levers at IDLE: the autothrust no longer commands thrust, and this is the position needed at touchdown for the ground spoilers.'),
      Q('When the A/THR is disconnected with THR LK active, what keeps the thrust constant?', 'The thrust stays at its last value until the levers are moved', ['The thrust goes to idle', 'The thrust follows the lever position at once', 'The FADEC returns to climb thrust'],
        'This is why the ECAM asks to move the thrust levers: the lock is released as soon as a lever is moved out of its detent.'),
      Q('By when must the thrust levers be at IDLE when landing?', 'By touchdown at the latest', ['At the 50 ft call', 'Only after the nose wheel is down', 'At the 20 ft call, exactly'],
        'Idle thrust lets the ground spoilers extend. Retarding earlier or later is allowed, but never after touchdown.')
    ]
  };
  // DRAFT END thr-levers-management
  // DRAFT BEGIN toga-lk
  DRILLS['toga-lk'] = {
    title: 'ENG TOGA LK', name: 'TOGA LK', sysWord: 'ENG', level: 2, sd: 'ENG', phase: 'Go-around · 1500 ft',
    brief: 'DRAFT (not checked against the FCOM): After a go-around the thrust levers are left in the TOGA detent and the TOGA lock caution comes up. Autothrust cannot take over thrust until the levers are moved.',
    learn: ['The TOGA lock keeps TOGA thrust set while the levers stay in the TOGA detent, so the autothrust is not allowed to reduce it.',
      'The FMA shows TOGA LK. The crew has to move the levers out of the TOGA detent to get thrust management back.',
      'After moving the levers to the climb gate, the autothrust can be armed again and thrust is set to the needed value.'],
    setup: function (s) { s.eng[0].n1 = 100; s.eng[1].n1 = 100; },
    memo: [],
    steps: [
      MASTER,
      A('THR LEVERS', 'MOVE', [THR1, THR2], { move: true, hint: 'Pedestal, thrust levers: move them out of the TOGA detent to the climb gate.', why: 'The levers are out of the TOGA detent, so the lock is released and thrust follows the lever position.' }),
      Q('Why must the thrust levers be moved out of the TOGA detent?', 'The lock holds TOGA thrust until the levers leave the detent', ['The autothrust has failed permanently', 'Both engines are over their N1 limit', 'The FADEC needs a reset first'],
        'While the levers sit in TOGA the thrust stays at takeoff value. Moving them releases the lock and gives back normal thrust control.'),
      Q('What does the FMA show while the lock is active?', 'TOGA LK', ['THR LK', 'A/THR OFF', 'MAN TOGA'],
        'THR LK is the message after an autothrust disconnection; TOGA LK is the different lock that holds TOGA thrust.')
    ],
    sts: { left: [], inop: [] },
    statusQ: Q('After moving the levers, what can the crew do with the autothrust?', 'Arm it again with the A/THR pushbutton and set the thrust', ['Nothing: it stays off for the rest of the flight', 'Reset it on the overhead panel', 'Wait for the FMGC to restart it'],
      'The lock only ties thrust to the lever position. Once released, the autothrust can be armed again in the normal way.')
  };
  // DRAFT END toga-lk
  // DRAFT BEGIN thrust-locked
  DRILLS['thrust-locked'] = {
    title: 'ENG 1 THRUST LOCKED', sysWord: 'ENG', level: 2, sd: 'ENG', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): in cruise, engine 1 stops answering its thrust lever. The thrust stays at the value it had, the FMA shows THR LK, and the ECAM asks you to move the lever.',
    learn: [
      'Thrust lock keeps the thrust where it is when the autothrust drops out or the engine stops following the lever. It holds until the lever is moved again.',
      'On the FMA, THR LK shows the lock. Left alone, thrust can stay at idle in a climb or high in a descent, so speed can drift away quickly.',
      'The fix is to move the lever by hand. Fly speed and flight path with pitch and watch the engine page while you do it.'
    ],
    setup: function (s) { s.eng[0].n1 = 84.2; },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      A('THR LEVER 1', 'MOVE', THR1, { move: true, hint: 'Pedestal, thrust levers: move lever 1 out of its detent.', why: 'Moving the lever releases the lock: the engine follows the lever again.' }),
      Q('What does THR LK on the FMA tell you?', 'Thrust is held at its current value until the lever is moved', ['Thrust is at idle and cannot rise', 'Autothrust is armed but not active', 'Thrust is limited to MCT'],
        'The lock freezes thrust where it was, which may be wrong for the phase of flight. Moving the lever ends it.'),
      N('.IF THRUST REMAINS LOCKED :', 'w'),
      N('-THR LEVER 1.......IDLE'),
      N('-ENG MASTER 1.......OFF'),
      Q('Why is speed watched closely while thrust is locked?', 'The thrust no longer follows the demand, so speed can drift', ['The speed bugs on the PFD freeze', 'The FACs stop computing VLS', 'The speed limit drops to 250 kt'],
        'With thrust held at a fixed value, a climb or a descent changes speed without any thrust correction. The pilot must adjust pitch or thrust.')
    ],
    sts: { left: [['', 'c']], inop: [] },
    statusQ: Q('After moving the lever, what shows the thrust is under control again?', 'Engine 1 N1 follows the lever and THR LK goes out', ['The FAULT light on the engine panel goes out', 'The ECAM changes to the FUEL page', 'MASTER CAUT stops flashing'],
      'The alert goes when the engine answers the lever. Check N1 on the ENG page against the lever position.')
  };
  // DRAFT END thrust-locked
  // DRAFT BEGIN tailpipe-fire
  // Source: FCOM PRO-ABN-ENG (Nov 2021) [QRH] ENGINE TAILPIPE FIRE; no ECAM or STATUS lines (QRH procedure)
  var TAILPIPE_FIRE_MASTER1 = ['ENGPED', 'ENG MASTER 1', 1], TAILPIPE_FIRE_START1 = ['MANSTART', 'ENG 1', 1], TAILPIPE_FIRE_ABLEED = ['AIR', 'APU\nBLEED', 1], TAILPIPE_FIRE_BEACON = ['LOWER', 'BEACON', 1];
  DRILLS['tailpipe-fire'] = {
    title: 'ENG TAILPIPE FIRE', level: 1, sd: 'ENG', phase: 'Ground · after engine 1 start',
    brief: 'FCOM: Engine 1 is starting on the ground. The EGT climbs well past the normal start value, and the ramp reports flames from the exhaust. No ENG FIRE alert comes up, because the fire is inside the engine core. This is the QRH procedure.',
    learn: ['An internal engine fire can happen at start or shutdown. The ground crew may see it, or the EGT does not fall after the ENG MASTER goes OFF.',
      'The fire loops do not cover the core, so there is no ENG FIRE warning.',
      'The cure is air: motoring the engine without fuel or ignition blows the flames out. For that the FADEC needs power, so the ENG FIRE pushbutton must not be pressed: it would cut the FADEC supply and stop the motoring.',
      'External fire agent can badly corrode the engine, so it is considered only if this procedure does not put the fire out.',
      'Maintenance action is due afterwards.'],
    setup: function (s) { s.onGround = true; s.alt = 0; s.phaseLabel = ''; },
    steps: [
      T('Move ENG MASTER 1 to OFF.', { ctl: TAILPIPE_FIRE_MASTER1, pos: 'OFF' },
        'This closes the fuel valves, so nothing more is fed to the fire.'),
      Q('Why must the ENG 1 FIRE pushbutton not be pressed here?', 'It would cut the FADEC power supply and so stop the motoring sequence', ['It would discharge the agent too early', 'It would shut the APU down', 'It cannot be pressed with the engine stopped'],
        'The dry crank needs the FADEC to run the starter valve. Without its supply the engine could not be motored.'),
      N('ENG MAN START 1 is OFF; now establish air bleed pressure.', 'c'),
      T('Select the APU bleed ON, to motor the engine (overhead AIR COND panel).', { ctl: TAILPIPE_FIRE_ABLEED, sel: true },
        'APU bleed, or the opposite engine bleed, gives the air to turn the starter. If neither is available and the other engine is shut down, external pneumatic power is connected.'),
      T('Set the BEACON ON (overhead EXT LT panel).', { ctl: TAILPIPE_FIRE_BEACON, pos: 'ON' }, 'Warns the ground crew that the engine is going to turn.'),
      T('Set the ENG MODE selector to CRANK.', { ctl: ENG_MODE, pos: 'CRANK' },
        'CRANK selects a dry crank: the starter turns the engine with no fuel and no ignition.'),
      T('Press the ENG 1 MAN START pushbutton to ON.', { ctl: TAILPIPE_FIRE_START1, sel: true },
        'The airflow through the core blows the flames and fuel vapour out of the tailpipe. The start valve re-opens by itself when N2 falls low enough, depending on the engine type.'),
      Q('Why is the engine motored instead of using the fire agent first?', 'The airflow takes out flames and fuel vapour, and the agent can corrode the engine', ['The agent bottles are empty on the ground', 'Motoring cools the fire shut-off valve', 'Agent cannot be used with the engine stopped'],
        'External agent is considered only if the procedure does not stop the fire.'),
      N('WHEN FIRE STOPPED:', 'w'),
      T('Release the ENG 1 MAN START pushbutton (OFF).', { ctl: TAILPIPE_FIRE_START1, sel: false },
        'Once the fire is out the motoring can stop.'),
      T('Set the ENG MODE selector back to NORM.', { ctl: ENG_MODE, pos: 'NORM' }, 'The panel is back in its normal configuration. Maintenance action is due.')
    ]
  };
  // DRAFT END tailpipe-fire
  // Source: FCOM PRO-ABN-ENG (Nov 2021) ENG 1(2) COMPRESSOR VANE, on-ground actions and STATUS; the E/WD title line and the in-flight AVOID THR CHANGES lines are not shown in a drill on the ground
  DRILLS['eng-compressor-vane'] = {
    title: 'ENG 1 COMPRESSOR VANE', name: 'ENG COMPRESSOR VANE', sysWord: 'ENG', level: 2, sd: 'ENG', phase: 'Ground · taxi out',
    brief: 'FCOM: on the ground the engine 1 low pressure compressor bleed valve or variable stator vane fails, and ENG 1 COMPRESSOR VANE comes up. On the ground the engine is shut down.',
    learn: ['The alert comes when the LPCBV or the variable stator vane is failed. In flight the crew only avoids (rapid) thrust changes, because a rapid change can stall the engine.',
      'On the ground the affected engine is brought to idle and shut down.',
      'If the autothrust is engaged, the thrust levers are lined up with the actual thrust and the autothrust is disconnected.'],
    setup: function (s) { s.onGround = true; s.alt = 0; s.phaseLabel = ''; },
    memo: [],
    steps: [
      MASTER,
      A('THR LEVER 1', 'IDLE', THR1, { pos: 'IDLE', hint: 'Pedestal, thrust levers: engine 1 lever to IDLE.', why: 'Idle takes the load off the engine before it is shut down.' }),
      A('ENG MASTER 1', 'OFF', ['ENGPED', 'ENG MASTER 1', 1], { pos: 'OFF', hint: 'Pedestal ENG panel: ENG MASTER 1 to OFF, after both pilots confirm engine 1.', why: 'On the ground the engine with the failed vane is shut down.' }),
      Q('In flight, why does the ECAM say to avoid rapid thrust changes?', 'A stator vane that disagrees with its command can make the engine stall on a rapid thrust change', ['The thrust levers are jammed', 'The FADEC cannot be reset in flight', 'The engine would overspeed the generator'],
        'On the ground it is simpler to shut the engine down; in the air the crew keeps thrust changes slow.')
    ],
    sts: { left: [['AVOID THR CHANGES', 'c']], inop: [] },
    statusQ: Q('What does the STATUS ask the crew to avoid?', 'Thrust changes', ['Flap selection', 'Speed brakes', 'Gear extension'], 'Quick thrust changes are the stall risk; the STATUS reminds the crew for the rest of the flight.')
  };
  // Source: FCOM PRO-ABN-ENG (Nov 2021) ENG 1(2) A/C FADEC SUPPLY; the FCOM shows the INOP SYS only (no E/WD actions), the rest STATUS/INOP lines still to come from the owner's screenshots
  DRILLS['eng-fadec-supply'] = {
    title: 'ENG 1 A/C FADEC SUPPLY', name: 'ENG A/C FADEC SUPPLY', sysWord: 'ENG', level: 2, sd: 'ENG', phase: 'Cruise · FL350',
    brief: 'FCOM: in flight the aircraft 28 V supply of engine 1 FADEC is lost on both EEC channels, or on one channel with no switching to the other. The ECAM shows the inoperative systems.',
    learn: ['The alert comes in flight when the aircraft 28 V supply of both EEC channels, or of one channel without a switch to the other, is lost. On the ground it comes when either channel loses the supply.',
      'The FADEC keeps its own backup power while the engine turns, so the engine can keep running.',
      'The STATUS lists what is lost: the reverser and the start of that engine.'],
    setup: function (s) { },
    memo: [],
    steps: [
      MASTER,
      Q('Which functions does the STATUS list as inoperative for engine 1?', 'The reverser of that engine and its engine start', ['The engine anti-ice and the bleed', 'The generator and the fuel pumps', 'The fire loops'],
        'The loss of the aircraft supply leaves the reverser and the engine start inoperative.')
    ],
    sts: { left: [], inop: ['REVERSER 1', 'ENG 1 START'] },
    statusQ: Q('When does the ECAM show the INOP SYS for this alert?', 'On a loss of the supply of both EEC channels, or of one channel with no switching to the other', ['At every EEC fault', 'Only on the ground', 'Only with the engine shut down'],
      'The FCOM lists those two cases for the inoperative systems.')
  };
  // Source: FCOM PRO-ABN-ENG (Nov 2021) [QRH] ENG RELIGHT (IN FLIGHT); no ECAM/STATUS lines (QRH procedure)
  var ENG_RELIGHT_M1 = ['ENGPED', 'ENG MASTER 1', 1], ENG_RELIGHT_XB = ['AIR', 'X BLEED', 1];
  DRILLS['eng-relight'] = {
    title: 'ENG 1 RELIGHT', name: 'ENG RELIGHT', level: 1, sd: 'ENG', phase: 'Cruise · FL250, ENG 1 shut down',
    brief: 'FCOM: engine 1 was shut down without fire or damage and the crew decides to try a relight in flight, following the QRH. Set the engine up, relight it, and put the panels back to normal.',
    learn: ['No relight is tried if the engine shows signs of damage, was shut down for a fire, or if a relight could start a fire.',
      'The thrust lever must be at idle and the mode selector at IGN. The crossbleed is opened so the working engine can supply air if the starter is needed.',
      'Light-up should come within 30 s after the fuel flow rises. Automatic start abort is not available in flight, so the crew watches N2 and EGT and acts if the start is abnormal.',
      'If the relight fails, the master goes OFF and the crew waits 30 s before another try, to drain the engine.'],
    setup: function (s) { var e = s.eng[0]; e.running = false; e.master = false; e.n1 = 14; e.n2 = 22; e.egt = 280; e.ff = 0; },
    memo: [],
    steps: [
      Q('When must no relight be attempted?', 'If the engine is damaged, was shut down for a fire, or a relight might cause a fire', ['If the aircraft is above FL 200', 'If the other engine is at idle', 'If the APU is running'],
        'A relight on a damaged or burning engine can make things worse, so the QRH rules these cases out first.'),
      N('ENG MASTER 1....OFF', 'c'),
      T('Check the ENG 1 thrust lever at IDLE (pedestal).', { ctl: THR1, pos: 'IDLE' }, 'Idle gives a smooth relight with no surge.'),
      T('Set the ENG MODE selector to IGN.', { ctl: ENG_MODE, pos: 'IGN' }, 'Igniters on for the relight.'),
      T('Open the crossbleed: X BLEED to OPEN (overhead AIR COND panel).', { ctl: ENG_RELIGHT_XB, pos: 'OPEN' }, 'If the engine is outside the windmilling start envelope, the FADEC opens the starter valve, and the opposite engine supplies the air.'),
      N('WING ANTI ICE (FOR STARTER ASSIST)...OFF', 'c'),
      Q('How long should light-up take after the fuel flow increases?', 'Within 30 s', ['Within 5 s', 'Within 2 min', 'Within 10 min'],
        'There is no automatic abort in flight. If the crew is unsure the engine has lit, moving the thrust lever forward shows whether it responds.'),
      T('Set ENG MASTER 1 to ON.', { ctl: ENG_RELIGHT_M1, pos: 'ON' }, 'Fuel and ignition come on.'),
      N('ENG PARAMETERS (N2, EGT)....MONITOR', 'c'),
      N('WHEN IDLE REACHED:', 'w'),
      T('Set the ENG MODE selector back to NORM.', { ctl: ENG_MODE, pos: 'NORM' }, 'The igniters go back to automatic.'),
      N('TCAS MODE SEL....TA/RA', 'c'),
      T('Set X BLEED back to AUTO.', { ctl: ENG_RELIGHT_XB, pos: 'AUTO' }, 'Normal bleed logic is restored, and the affected systems are restored.'),
      Q('If the engine does not relight, what is done before another start?', 'ENG MASTER OFF, then wait 30 s to drain the engine', ['Leave the master ON and try again at once', 'Pull the FADEC circuit breaker', 'Switch the crossbleed to SHUT'],
        'Fuel left in the engine would make the next light-up rough.')
    ]
  };
  // Source: FCOM PRO-ABN-ENG (Nov 2021) [QRH] HIGH ENGINE VIBRATION (in flight, icing suspected); no ECAM/STATUS lines (QRH procedure)
  var ENG_VIB_E1 = ['ANTIICE', 'ENG 1', 1], ENG_VIB_E2 = ['ANTIICE', 'ENG 2', 1];
  DRILLS['eng-high-vibration'] = {
    title: 'HIGH ENGINE VIBRATION', level: 1, sd: 'ENG', phase: 'Cruise · FL350, icing conditions',
    brief: 'FCOM: in icing conditions the N1 vibration of engine 1 rises above the advisory, with no other engine parameter changing. A guided look at the QRH: check the parameters, then shed the ice.',
    learn: ['The VIB advisory (N1 or N2 of 5 units or more) is a guide to watch the engine more closely. By itself it does not need a shutdown.',
      'High N1 vibration usually comes with airframe vibration. High N2 vibration can occur with none, and may come with smoke or a burning smell from compressor blade tips touching their seals.',
      'Vibration that rises in icing, with no other parameter changing, points to ice on the fan blades or spinner. Thrust variations shed it.',
      'On the ground, if N2 vibration is above 6.5 during start, the master is set OFF; up to three new start attempts are allowed, each after full spool down.'],
    setup: function (s) { var e = s.eng[0]; e.vib1 = 6.2; e.vib2 = 3.0; },
    memo: [],
    steps: [
      N('ENG PARAMETERS....CHECK', 'c'),
      Q('Why are the EGT and the other engine compared in the first check?', 'To see if vibration is the only abnormal parameter, which points to ice', ['To decide which fire loop to test', 'To set the thrust for approach', 'To find which pack to switch off'],
        'The QRH asks to check the parameters, especially EGT, against the other engine. Icing is suspected if N1 vibration rises with no other change.'),
      N('IF ICING SUSPECTED:', 'w'),
      N('A/THR....OFF (instinctive disconnect)', 'c'),
      T('Thrust lever 1 back to IDLE, if flight conditions permit (pedestal).', { ctl: THR1, pos: 'IDLE' }, 'One engine at a time: idle, then thrust is increased above 90 % N1 to throw off the ice.'),
      T('ENG 1 ANTI ICE ON (overhead ANTI ICE panel).', { ctl: ENG_VIB_E1, sel: true }, 'If anti-ice is off, switch it on at idle fan speed.'),
      T('ENG 2 ANTI ICE ON, about 30 s later.', { ctl: ENG_VIB_E2, sel: true }, 'One engine after the other, with about 30 s between.'),
      Q('After each thrust variation, what shows that the ice is shedding?', 'The vibrations decrease', ['The EGT rises sharply', 'The N2 drops to idle', 'The FADEC resets'],
        'When the ice has gone, vibration returns to normal and normal engine operation can resume. If it stays high at idle, thrust is set temporarily to 90 % N1 if conditions permit.'),
      Q('If icing is not suspected and vibration stays above the advisory, what is done?', 'Reduce thrust below the advisory threshold if conditions permit, and shut the engine down after landing if it continues', ['Shut the engine down at once', 'Select ENG ANTI ICE OFF', 'Press the ENG FIRE pushbutton'],
        'The advisory alone does not require a shutdown; the engine is reported in the log book.')
    ]
  };
  // Source: FCOM PRO-ABN-ENG (Nov 2021) [QRH] ON GROUND - NON ENG SHUTDOWN AFTER ENG MASTER OFF; no ECAM/STATUS lines (QRH procedure)
  DRILLS['eng-non-shutdown'] = {
    title: 'ENG NON SHUTDOWN', name: 'ON GROUND - NON ENG SHUTDOWN', level: 1, sd: 'ENG', phase: 'Ground · engine 1 master OFF',
    brief: 'FCOM: on the ground the ENG MASTER 1 is set to OFF, but the engine does not wind down as expected. The QRH tells you to look at the LP fuel valve on the FUEL page.',
    learn: ['Setting the ENG MASTER to OFF is the normal way to shut an engine down. This procedure is for when the engine keeps running.',
      'If the LP fuel valve shows closed (amber cross line) nothing more is needed. If it is open, the ENG FIRE pushbutton is pressed, which forces the valve to close.',
      'In both cases the engine stops after a delay of up to 2 min 30 s, as the fuel between the LP valve and the nozzles is burned. The delay depends on the airport altitude and the fuel recirculation.',
      'The ground crew are told.'],
    setup: function (s) { s.onGround = true; s.alt = 0; s.phaseLabel = ''; },
    memo: [],
    steps: [
      T('Select the FUEL page on the SD.', { sd: 'FUEL' }, 'The LP fuel valve position of the engine is on this page.'),
      Q('If the LP fuel valve is closed (cross line amber), what is the crew action?', 'None: the engine will shut down by itself', ['Press the ENG FIRE pushbutton', 'Open the crossfeed', 'Move ENG MASTER ON and OFF again'],
        'A closed valve means the fuel is already cut. The engine shuts down once the remaining fuel is burned.'),
      N('IF LP FUEL VALVE OPEN:', 'w'),
      T('Open the overhead FIRE panel: the ENG 1 FIRE pushbutton is pushed (guard lifted).', { panel: 'FIRE' }, 'The ENG FIRE pushbutton forces the LP fuel valve closed.'),
      N('GROUND CREW....NOTIFY', 'c'),
      Q('How long can the engine take to shut down after this?', 'Up to 2 min 30 s', ['At once', 'About 10 s', 'Up to 15 min'],
        'The engine stops only when the fuel between the LP valve and the nozzles has burned.')
    ]
  };
  // DRAFT BEGIN oei-bleed-management
  var OEI_BLEED_ENG1 = ['AIR', 'ENG 1\nBLEED', 1], OEI_BLEED_APU = ['AIR', 'APU\nBLEED', 1], OEI_BLEED_X = ['AIR', 'X BLEED', 1];
  DRILLS['oei-bleed-management'] = {
    title: 'OEI BLEED MANAGEMENT', level: 1, sd: null, phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): Engine 1 has failed and is shut down. A guided look at how the air system is managed on one engine: what the dead side loses, and how the APU or the crossbleed keeps the packs and anti-ice supplied.',
    learn: [
      'Each engine normally supplies its own side: engine 1 bleed feeds pack 1, engine 2 bleed feeds pack 2. The crossbleed valve between them is closed in normal flight.',
      'With an engine shut down, its bleed valve closes and the pack on that side has no air unless the crossbleed opens or the APU supplies it.',
      'Bleed air costs thrust. On one engine every kilogram of air taken by the packs and anti-ice is thrust you may need for the climb, the approach and a go-around.',
      'The APU bleed can feed both packs through the crossbleed, which keeps the demand off the one working engine. It is limited in altitude, so it is mainly a descent, approach and landing tool.'
    ],
    setup: function (s) { var e = s.eng[0]; e.running = false; e.master = false; e.n1 = 0; e.n2 = 0; e.egt = 0; e.ff = 0; s.bleed.engBleed[0] = false; s.bleed.packFlow[0] = false; s.bleed.outT[0] = 20; s.bleed.compT[0] = 20; },
    steps: [
      T('Press BLEED on the ECAM control panel to show the bleed page.', { sd: 'BLEED' },
        'On the BLEED page, engine 1 shows no pressure and its pack has no flow. Engine 2 still feeds pack 2 on its own side.'),
      Q('With engine 1 shut down and nothing else changed, what happens to pack 1?', 'It has no air supply, because the crossbleed is closed',
        ['It keeps running from the pressure left in the duct', 'It switches itself to ram air', 'Engine 2 feeds it automatically at once'],
        'Each pack is fed from the bleed on its own side. Until the crossbleed opens or the APU supplies the duct, the failed side has no air.'),
      T('Open the overhead AIR COND panel.', { panel: 'AIR' },
        'The bottom row holds the bleed controls from the left: ENG 1 BLEED, RAM AIR, APU BLEED, the X BLEED selector and ENG 2 BLEED.'),
      T('Set ENG 1 BLEED to OFF.', { ctl: OEI_BLEED_ENG1, sel: true },
        'The valve of a shut down engine should be closed on purpose: it keeps a dead or damaged engine from being a path for air or leaks.'),
      T('Start the APU: MASTER SW ON (lower overhead / APU panel).', { ctl: APU_MASTER, sel: true },
        'The APU gives a second source of air that does not take thrust from the working engine. Press START next and wait for AVAIL before using its bleed.'),
      T('Set APU BLEED ON.', { ctl: OEI_BLEED_APU, sel: true },
        'ON (blue) opens the APU bleed valve. With the X BLEED in AUTO, the crossbleed opens by itself and the APU feeds both packs.'),
      Q('What does the X BLEED selector in AUTO do when the APU bleed is on?', 'The crossbleed opens so the APU air reaches both sides',
        ['It stays shut to keep the sides apart', 'It shuts the engine 2 bleed', 'It starts the second pack'],
        'AUTO opens the crossbleed with APU bleed in use, and closes it by itself on a wing, pylon or APU bleed leak. SHUT and OPEN are the manual positions.'),
      Q('The APU is not available. How can pack 1 be supplied from the working engine?', 'Set X BLEED to OPEN so engine 2 bleed feeds both sides',
        ['Set ENG 1 BLEED back to ON', 'Set RAM AIR ON', 'Set PACK 1 OFF then ON'],
        'Manual OPEN joins the two ducts. The one engine then carries both packs (and any anti-ice), so the thrust cost is higher: consider turning a pack off when thrust is short.'),
      Q('Why is the APU bleed useful on the approach with one engine out?', 'It takes the air demand off the working engine, leaving all its thrust for the flight path',
        ['It makes the engine run cooler on the ground', 'It speeds up the descent', 'It replaces the need for cabin pressure control'],
        'Packs and anti-ice draw air from the engine and reduce the thrust it can give. Moving that demand to the APU keeps thrust available for a go-around.')
    ]
  };
  // DRAFT END oei-bleed-management
  // DRAFT BEGIN oei-go-around
  var OEIGA_GEAR = ['LGLEVER', 'Landing gear lever', 1];
  DRILLS['oei-go-around'] = {
    title: 'OEI GO AROUND', level: 1, sd: 'ENG', phase: 'Approach · 1500 ft AGL, ENG 2 failed',
    brief: 'DRAFT (not checked against the FCOM): Engine 2 has failed on the approach and the crew goes around on engine 1 alone. Fly the go-around: thrust, rotation, rudder, configuration, then the acceleration and clean-up.',
    learn: [
      'Only the operating engine\'s thrust lever goes to TO GA. The failed engine\'s lever is not moved for the go-around itself; the ECAM engine failure actions are done later, once the aircraft is stable.',
      'One engine pushes the aircraft towards the failed side: with engine 2 out, the nose yaws right, so the PF needs left rudder and then trims it away.',
      'Fly the flight director (SRS). With one engine out the pitch target is only a little above 12 degrees, so rotate smoothly and avoid a bigger or faster pitch-up.',
      'Gear up only after a positive climb is confirmed. The flaps come back one step at the call, then on the speed schedule once the aircraft has accelerated at the engine-out acceleration altitude.',
      'Target speed in the clean configuration is green dot (best lift to drag with one engine out).'
    ],
    setup: function (s) { var e = s.eng[1]; e.running = false; e.n1 = 4; e.n2 = 8; e.egt = 180; e.ff = 0; e.oilP = 8; },
    steps: [
      T('Set up the approach: select the landing gear lever DOWN.', { ctl: OEIGA_GEAR, pos: 'DOWN' }, 'The gear lever is on the main panel, to the right of the displays. The approach is flown with the gear down and flaps 3.'),
      N('ENG 2 fails on the approach and the crew decides to go around. PF: "Go around, flaps."'),
      T('Open the thrust levers on the pedestal.', { panel: 'THR' }, 'For the go-around only the lever of the operating engine (1) is pushed to the TO GA detent. The failed engine\'s lever is left for the ECAM actions.'),
      Q('Which thrust lever or levers are set to TO GA for the single-engine go-around?', 'Only the lever of the operating engine', ['Both levers', 'Only the lever of the failed engine', 'Both levers, then the failed one is pulled back'],
        'The failed engine gives no thrust and its lever is dealt with by the ECAM actions later; asking for TO GA on it would add nothing and could confuse the later actions.'),
      T('Open the rudder trim panel on the pedestal.', { panel: 'RUDTRIM' }, 'The rotary switch trims the rudder left or right, and RESET returns it to zero. It has no effect with the autopilot engaged.'),
      Q('With engine 2 failed, which way does the aircraft yaw, and how does the PF correct it?', 'Towards the failed engine (right): left rudder, then trim the rudder', ['Towards the operating engine (left): right rudder, then trim', 'It does not yaw because the autopilot corrects it', 'Towards the failed engine: use aileron only'],
        'The thrust of the operating engine is off the centreline, so the nose moves towards the failed side. Opposite rudder holds the heading and the rudder trim takes the pedal force away.'),
      T('Open the flaps lever on the pedestal.', { panel: 'FLAPS' }, 'At the go-around call the PM retracts the flaps one step (from 3 to 2): the lift stays good and the drag falls.'),
      Q('When is the landing gear selected up?', 'When a positive rate of climb is confirmed', ['At the go-around call, before rotation', 'At the engine-out acceleration altitude', 'Once the flaps are fully retracted'],
        'Gear up comes after the aircraft is climbing, shown on the altimeter and vertical speed. Selecting it earlier risks the aircraft settling back onto the runway.'),
      T('Positive climb: select the landing gear lever UP.', { ctl: OEIGA_GEAR, pos: 'UP' }, 'The gear lever is on the main panel.'),
      N('At the engine-out acceleration altitude the PF lowers the pitch to accelerate and the clean-up begins.'),
      Q('What does the PF do at the engine-out acceleration altitude?', 'Lower the pitch to accelerate, then retract the flaps on the speed schedule', ['Climb at the same pitch until the flaps are retracted', 'Reduce thrust to idle on the operating engine', 'Level off and wait for the failed engine to restart'],
        'Speed is gained by trading climb for acceleration. The flaps come back at their speeds (F, then S) and the aircraft ends up clean at green dot speed.'),
      Q('Which thrust setting is selected on the operating engine at that point?', 'Maximum continuous thrust (the FLX MCT detent)', ['Climb thrust (the CL detent)', 'TO GA until the aircraft is clean', 'Idle'],
        'The FMA calls for the lever to be brought back to MCT at the acceleration altitude; TO GA is time-limited and is not kept for the whole clean-up.'),
      Q('Which speed is flown in the clean configuration after an engine failure?', 'Green dot speed', ['VAPP', 'VLS plus 10 knots', 'The speed set before the failure'],
        'Green dot is the engine-out operating speed in clean configuration: it gives the best climb gradient with one engine out.')
    ]
  };
  // DRAFT END oei-go-around
  // DRAFT BEGIN oei-app-and-landing
  // Source: FCOM PRO-ABN-ENG (Nov 2021) [QRH] ONE ENGINE INOPERATIVE - CIRCLING APPROACH and STRAIGHT-IN APPROACH; the maximum-weight table is not reproduced; go-around and bleed notes are in their own drills
  DRILLS['oei-app-and-landing'] = {
    title: 'OEI APP AND LANDING', level: 1, sd: null, phase: 'Approach · 4000 ft, ENG 1 shut down',
    brief: 'FCOM: One engine has been shut down and the crew is now flying the approach on the other. A guided look at the QRH rules for a straight-in and a circling approach.',
    learn: ['Straight-in, with no level-off expected on final: CONF FULL is delayed until the aircraft is established on the final descent.',
      'Straight-in, with a level-off expected: land in CONF 3, which saves a configuration change on short final.',
      'Circling: the aircraft must be able to hold level flight in CONF 3 with the gear down. The QRH gives a maximum weight for that, by airport elevation and OAT. Above it, the gear extension is delayed so that level flight can be kept.',
      'For a circling approach the landing is made with flap 3, and the GPWS LDG FLAP 3 is set ON so that the "too low flaps" alert does not sound.',
      'Circling below 750 ft RA gives the "L/G GEAR NOT DOWN" alert, which EMER CANC silences. If the gear is not down and locked at 500 ft RA the GPWS says "TOO LOW GEAR".'],
    setup: function (s) { s.alt = 4000; s.phaseLabel = 'APPR'; s.eng[0].running = false; s.eng[0].master = false; s.eng[0].n1 = 0; s.eng[0].n2 = 0; s.eng[0].egt = 0; s.eng[0].ff = 0; },
    memo: [],
    steps: [
      T('Look at the ENG page on the SD.', { sd: 'ENG' }, 'Engine 1 shows SHUTDOWN. All the thrust now comes from engine 2.'),
      N('STRAIGHT-IN: NO LEVEL OFF EXPECTED', 'w'),
      N('DELAY CONF FULL UNTIL ESTABLISHED ON FINAL DESCENT'),
      Q('On a straight-in approach with no level-off expected, when is CONF FULL selected?', 'Once the aircraft is established on the final descent', ['Never: FULL is not allowed with one engine out', 'At the start of the approach', 'Only after the gear is up'],
        'FULL is not forbidden: it is delayed to the final descent, so the extra drag and thrust demand come only when the path is stable.'),
      N('STRAIGHT-IN: LEVEL OFF EXPECTED', 'w'),
      N('FOR LANDING: USE CONF 3'),
      N('CIRCLING APPROACH', 'w'),
      N('FOR LANDING: USE FLAP 3'),
      T('GPWS LDG FLAP 3 ON (overhead GPWS panel).', { ctl: ['GPWS', 'LDG\nFLAP 3', 1], sel: true },
        'The ground proximity system now expects flap 3 for landing and will not warn of low flaps.'),
      Q('Above the maximum weight for circling in CONF 3 with the gear down, what does the QRH say to do?', 'Delay the gear extension so that level flight can be maintained', ['Circle with flap FULL', 'Switch off the GPWS', 'Climb to the minimum safe altitude and extend the gear there'],
        'At that weight the aircraft cannot hold level flight in CONF 3 with the gear down, so the gear comes down as late as possible.'),
      Q('Why is CONF 3 preferred for the landing on one engine?', 'It saves a configuration change on short final', ['It gives the shortest landing distance', 'The slats cannot extend with one engine', 'It keeps the autothrust engaged'],
        'Fewer changes close to the ground keep the workload and the yaw changes small.')
    ]
  };
  // DRAFT END oei-app-and-landing
  // DRAFT BEGIN eng-fail-after-v1
  var ENG_FAIL_AFTER_V1_THR = ['THR', 'Thrust lever 1', 1], ENG_FAIL_AFTER_V1_MSTR = ['ENGPED', 'ENG MASTER 1', 1];
  DRILLS['eng-fail-after-v1'] = {
    title: 'ENG 1 FAIL', sysWord: 'ENG', level: 2, sd: 'ENG', phase: 'Take-off · after V1, 400 ft',
    brief: 'DRAFT (not checked against the FCOM): ' + 'Take-off with both engines at TOGA. Engine 1 fails after V1. You have continued the take-off, the aircraft is climbing through 400 ft and ECAM shows ENG 1 FAIL.',
    learn: [
      'After V1 the take-off is continued: the aircraft is safer in the air than stopped on what is left of the runway.',
      'Fly the aircraft first: rotate to the SRS pitch, keep the wings level and use the rudder to stop the yaw. The ECAM actions wait until the flight path is stable, usually above 400 ft AAL.',
      'The thrust levers stay in the take-off detent until the acceleration altitude. The failed engine is only dealt with after that, and the live engine is never touched by mistake: the lever of the failed engine is confirmed before it is moved.',
      'The ENG page shows the failed engine winding down; ENG MASTER OFF closes its fuel valves and the page shows SHUTDOWN.'
    ],
    setup: function (s) {
      s.onGround = false; s.alt = 1500; s.phaseLabel = 'CLB';
      Object.assign(s.eng[0], { running: false, master: true, n1: 14, n2: 22, egt: 310, ff: 0, oilP: 30 });
    },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      Q('The engine fails just after V1. What is the first priority?', 'Continue the take-off, fly the SRS pitch and control the yaw with the rudder',
        ['Reject the take-off', 'Read the ECAM actions at once', 'Pull back both thrust levers'],
        'After V1 the crew goes on. The pilot flying keeps the aircraft under control; the ECAM actions are only started once the flight path is established.'),
      A('THR LEVER 1', 'IDLE', ENG_FAIL_AFTER_V1_THR, { pos: 'IDLE', hint: 'Pedestal: thrust lever 1 to IDLE. Confirm it is the failed engine first.',
        why: 'The failed engine is taken to idle before it is shut down.' }),
      Q('Why is the lever confirmed before it is moved?', 'Moving the wrong lever would take thrust from the engine that is still working',
        ['The failed engine has no lever', 'The lever of a failed engine is locked', 'It starts the engine relight'],
        'With one engine already lost, closing the good one would leave no thrust at all, so the PF and PM check the engine and lever together.'),
      A('ENG MASTER 1', 'OFF', ENG_FAIL_AFTER_V1_MSTR, { pos: 'OFF', fx: function (s) { s.eng[0].master = false; }, hint: 'Pedestal, ENG panel: ENG MASTER 1 to OFF.',
        why: 'This closes the fuel valves and shuts the engine down.' }),
      Q('When are these actions normally started after an engine failure at take-off?', 'Once the aircraft is stable on its climb path, above about 400 ft',
        ['Before V1 is reached', 'At once, below 100 ft', 'Only after landing'],
        'Handling the failure low down takes attention from flying. The crew first gets the aircraft established, then reads the ECAM, usually from 400 ft.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'ENG', text: 'The ENG page shows engine 1 shut down. Compare it with engine 2.', note: 'ENG 1 FAIL cleared. The ENG page is shown.',
        q: Q('What is the next step in the flight path after the engine is secured?', 'Level off at the engine-out acceleration altitude, accelerate and clean up on green dot',
          ['Keep climbing at the take-off speed', 'Turn back and land at once', 'Reduce the live engine to CLB at 400 ft'],
          'The live engine stays at TOGA up to the acceleration altitude. The aircraft then accelerates, retracts the flaps and slats at the usual speeds, and flies green dot clean.') },
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [['MAX SPEED........320/.77', 'c'], ['', 'c'], ['APPR PROC : OEI', 'w'], ['FOR LDG.......USE FLAP 3', 'c'], ['', 'c'], ['FUEL CONSUMPT INCRSD', 'g'], ['SINGLE ENG OPS', 'g']],
          inop: ['ENG 1 BLEED', 'ENG 1 REVERSER', 'GEN 1', 'G ENG 1 PUMP', 'PACK 1', 'CAT 3 DUAL'] },
        text: 'STATUS is shown. Review it with the other pilot.', note: 'STATUS is shown.',
        q: Q('Which hydraulic system loses its engine-driven pump with engine 1 out?', 'Green',
          ['Blue', 'Yellow', 'All three systems'],
          'Engine 1 drives the green pump. The PTU can still keep green pressurised from yellow, which is why this is an inconvenience and not a dual failure.') }
    ]
  };
  // DRAFT END eng-fail-after-v1
  // DRAFT BEGIN eng-fail-in-cruise
  var ENG_FAIL_IN_CRUISE_THR1 = ['THR', 'Thrust lever 1', 1], ENG_FAIL_IN_CRUISE_MSTR1 = ['ENGPED', 'ENG MASTER 1', 1];
  DRILLS['eng-fail-in-cruise'] = {
    title: 'ENG 1 FAIL', name: 'ENG FAIL IN CRUISE', sysWord: 'ENG', level: 2, sd: 'ENG', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): In cruise, engine 1 flames out and spools down. The autopilot stays on. Secure the engine, then plan the drift-down and the single-engine arrival.',
    learn: ['An engine failure in cruise is flown as ECAM first, then the drift-down strategy. Fly the aircraft, keep the autopilot on if it is working, and set the other engine to maximum continuous thrust.',
      'The ECAM first idles the thrust lever and shuts the engine down with its master lever. Only when there is visible damage or a fire does the crew go on to the fire pushbutton and the agent.',
      'Without a fire or damage, a relight or restart may be attempted once the situation is stable, using the QRH or FCTM procedure.',
      'The loss of the engine takes its generator, bleed and hydraulic pump with it. The other side carries the systems: the bus tie closes by itself.'],
    memo: [],
    memoDone: [{ t: 'ENG 1 SHUT DOWN', c: 'g' }],
    setup: function (s) {
      var e = s.eng[0], e1 = s.elec;
      e.running = false; e.n1 = 14; e.n2 = 22; e.egt = 330; e.ff = 0; e.oilP = 18; e.vib1 = 0.2; e.vib2 = 0.3;
      e1.genView[0].on = false; s.bleed.engBleed[0] = false;
    },
    lights: [],
    steps: [
      MASTER,
      Q('The thrust of one engine is lost and the autopilot is still on. What does the PF do first?', 'Keep flying the aircraft and the autopilot, then call for the ECAM actions',
        ['Disconnect the autopilot and descend at once', 'Shut the engine down before anything else', 'Push the fire pushbutton'],
        'The PF keeps control of the flight path first. The ECAM actions are read and done only on the PF\'s call, with the PM confirming each one.'),
      A('THR LEVER 1', 'IDLE', ENG_FAIL_IN_CRUISE_THR1, { pos: 'IDLE', hint: 'Pedestal, thrust levers: lever 1 to IDLE.',
        why: 'The failed engine must not be left with thrust demand while it is checked and shut down.' }),
      A('ENG MASTER 1', 'OFF', ENG_FAIL_IN_CRUISE_MSTR1, { pos: 'OFF', hint: 'Pedestal ENG panel: lift ENG MASTER 1 to OFF.',
        fx: function (s) { s.eng[0].master = false; },
        why: 'Closes the fuel valves and shuts the engine down. The PM checks the correct lever and confirms before it is moved.' }),
      Q('Why does the PM confirm the thrust lever and the ENG MASTER before the PF moves them?', 'Moving the wrong lever would take the thrust of the good engine',
        ['They are the only actions that need the autopilot off', 'The FADEC cannot detect which engine failed', 'The levers are guarded and need two hands'],
        'Thrust levers and ENG MASTER switches are critical actions: the PF points at the lever, the PM confirms it is the failed engine, and only then is it moved.'),
      N('.IF DAMAGE :', 'w'),
      N(' -ENG 1 FIRE P/B....PUSH', 'c'),
      N(' -AGENT 1 AFTER 10S...DISCH', 'c'),
      Q('When is the engine 1 fire pushbutton used on an ENG FAIL?', 'Only if there is a fire or visible engine damage',
        ['Always, straight after the ENG MASTER', 'Only when the engine has been shut down more than ten minutes', 'Never: ENG MASTER OFF does the same'],
        'The fire pushbutton also closes the hydraulic, bleed and fuel valves and arms the squibs, which is not needed for a plain flameout. It is kept for fire or damage.'),
      N('.IF NO DAMAGE :', 'w'),
      N(' -ENG RESTART MAY BE ATTEMPTED', 'c', { why: 'FCTM / QRH: only once the situation is stable.' })
    ],
    seq: [
      { lines: [N('ENG 1 SHUT DOWN', 'g')], memo: [{ t: 'ENG 1 SHUT DOWN', c: 'g' }], sd: 'ENG',
        text: 'The ENG page shows the engine shut down: no fuel flow, N1 and N2 falling, the oil pressure low.', note: 'ENG 1 FAIL actions done. Look at the ENG page.',
        q: Q('After the actions, what is the aircraft\'s plan for the cruise?', 'Select MCT on the good engine and drift down to the single-engine level-off altitude',
          ['Stay at FL350 on the good engine at climb thrust', 'Descend to 10 000 ft at once', 'Fly on to the destination at idle on both engines'],
          'One engine cannot hold FL350 at normal weight, so the aircraft descends at maximum continuous thrust at the best speed until it can level off.') },
      { lines: [], memo: [{ t: 'ENG 1 SHUT DOWN', c: 'g' }], sd: 'STS',
        sts: { left: [['MAX FL.......SEE QRH', 'c'], ['', 'c'], ['APPR PROC', 'w'], [' -FOR LDG: SINGLE ENG PROC', 'c'], ['LDG DIST PROC......APPLY', 'c'], ['', 'c'],
          ['ENG 1 SHUT DOWN', 'g']],
          inop: ['GEN 1', 'ENG 1 BLEED', 'REVERSER 1', 'G ENG 1 PUMP', 'PACK 1'] },
        text: 'STATUS is shown. Review it with the other pilot.', note: 'STATUS is shown.',
        q: Q('What does INOP SYS show for the failed engine\'s generator and bleed?', 'They are listed as lost: the other engine carries them',
          ['They stay available through the APU', 'They are listed only on the ground', 'They are not affected by an engine failure'],
          'GEN 1, the engine 1 bleed and its green pump go with the engine. The remaining generator takes over the whole network through the bus tie, so electrical load matters.') }
    ]
  };
  // DRAFT END eng-fail-in-cruise
  // DRAFT BEGIN all-eng-fail
  // Source: FCOM PRO-ABN-ENG (Nov 2021) ENG ALL ENGINES FAILURE (ECAM) and [QRH] ALL ENG FAIL (relight branch); the SD page for the secondary failures is not in the FCOM text
  var ALL_ENG_FAIL_M1 = ['ENGPED', 'ENG MASTER 1', 1], ALL_ENG_FAIL_M2 = ['ENGPED', 'ENG MASTER 2', 1], ALL_ENG_FAIL_ABLEED = ['AIR', 'APU\nBLEED', 1], ALL_ENG_FAIL_EMER = ['EMERELEC', 'MAN ON', 1];
  DRILLS['all-eng-fail'] = {
    title: 'ENG ALL ENGINES FAILURE', sysWord: 'ENG', level: 3, sd: 'ENG', phase: 'Cruise · FL240',
    brief: 'FCOM: in cruise both engines flame out after a severe storm. The ECAM procedure secures the RAT and the emergency generator and sets the relight speed; then the QRH ALL ENG FAIL paper procedure is flown: windmill relight, then a starter-assisted relight with the APU.',
    learn: ['The ECAM procedure has one job: make sure the RAT comes out and the emergency generator is connected. Everything else is in the paper QRH procedure that the last line calls for.',
      'In climb or cruise at high power the crew must fly at or above the optimum relight speed, or the engine cores can lock.',
      'Windmill relight can be repeated until it works or the APU bleed is available. The starter-assisted relight uses the APU bleed, one engine at a time, and is flown at green dot speed below FL 200.',
      'Between two tries on the same engine the master lever stays OFF for at least 30 s so the engine drains.'],
    setup: function (s) { s.eng.forEach(function (e) { e.running = false; e.n1 = 14; e.n2 = 22; e.egt = 280; e.ff = 0; }); s.elec.ac = [false, false]; s.elec.rat = true; s.fctl.law = 'ALTN'; },
    lights: [GEN1, GEN2],
    memo: [{ t: 'LAND ASAP', c: 'r' }, { t: 'RAT OUT', c: 'g' }, { t: 'EMER GEN', c: 'g' }],
    steps: [
      MASTER,
      A('EMER ELEC PWR MAN ON', 'PRESS', ALL_ENG_FAIL_EMER, { press: true, hint: 'Overhead EMER ELEC PWR panel: MAN ON is guarded, lift the guard and press it.', why: 'It makes sure the RAT comes out and the emergency generator is connected.' }),
      Q('What is the purpose of the ECAM procedure for ALL ENGINES FAILURE?', 'To secure the RAT extension and the emergency generator connection', ['To relight both engines in sequence', 'To prepare the ditching', 'To restore the packs and the cabin pressure'],
        'The relight and landing steps are in the QRH paper procedure. The ECAM only has to guarantee electrical and hydraulic power first.'),
      N('OPT RELIGHT SPD....280/.77'),
      A('APU (BELOW FL 250)', 'START', [APU_MASTER, APU_START], { hint: 'Overhead APU panel: MASTER SW ON, then START.', why: 'The APU gives power and, below FL 200, the bleed for a starter-assisted relight.' }),
      A('THR LEVERS', 'IDLE', [THR1, THR2], { pos: 'IDLE', hint: 'Pedestal, thrust levers: both back to IDLE.', why: 'A relight needs idle: the engine settles at a stable idle and cannot surge.' }),
      A('FAC 1', 'OFF THEN ON', FAC1, { reset: true, sel: false, hint: 'Overhead FLT CTL panel: FAC 1 OFF, then ON again.', why: 'It brings back the characteristic speeds on the PFD and the rudder trim.' }),
      N('GLDG DIST: 2NM/1000FT'),
      N('DIVERSION.....INITIATE'),
      N('ALL ENG FAIL PROC....APPLY'),
      Q('Why is the optimum relight speed flown?', 'The airflow keeps the engines turning fast enough for a relight and stops the core locking', ['It is the best glide speed', 'It keeps the RAT above its minimum speed', 'It is the maximum speed with the gear down'],
        'A windmilling engine has no starter help: only the air through it makes the compression to relight. At high power, slower speeds can lock the core.'),
      T('QRH ALL ENG FAIL, if relight can be attempted: set the ENG MODE selector to IGN.', { ctl: ENG_MODE, pos: 'IGN' }, 'Continuous ignition on both engines.'),
      T('Windmill relight, approaching or below FL 300: set ENG MASTER OFF (engine 1).', { ctl: ALL_ENG_FAIL_M1, pos: 'OFF' }, 'OFF for 30 s drains the engines before the try.'),
      T('Windmill relight, approaching or below FL 300: set ENG MASTER OFF (engine 2).', { ctl: ALL_ENG_FAIL_M2, pos: 'OFF' }, 'Same for engine 2.'),
      T('After 30 s, set ENG MASTER back to ON (engine 1).', { ctl: ALL_ENG_FAIL_M1, pos: 'ON' }, 'Both engines are tried together. Windmill attempts can be repeated until the APU bleed is available.'),
      T('After 30 s, set ENG MASTER back to ON (engine 2).', { ctl: ALL_ENG_FAIL_M2, pos: 'ON' }, 'Same for engine 2.'),
      Q('Why leave the masters OFF for 30 s between attempts?', 'To drain the unburnt fuel from the engine before the next try', ['To let the RAT speed up', 'To let the FADEC load the nav database', 'To cool the starter'],
        'Fuel left from the last try makes the next light-up rough: a stall, an EGT overlimit or a tailpipe fire.'),
      T('If the windmill relight fails, below FL 200: ENG MASTER OFF again (engine 1).', { ctl: ALL_ENG_FAIL_M1, pos: 'OFF' }, 'Drain the engines before the starter-assisted attempt, flown at green dot speed.'),
      T('If the windmill relight fails, below FL 200: ENG MASTER OFF again (engine 2).', { ctl: ALL_ENG_FAIL_M2, pos: 'OFF' }, 'Same for engine 2.'),
      T('APU BLEED ON (overhead AIR COND panel).', { ctl: ALL_ENG_FAIL_ABLEED, sel: true }, 'The APU bleed drives the engine starter.'),
      T('ENG MASTER 1 ON: one engine at a time.', { ctl: ALL_ENG_FAIL_M1, pos: 'ON' }, 'The APU bleed has air for only one starter.'),
      Q('Why start only one engine on APU bleed?', 'APU bleed pressure is enough for one starter at a time', ['The other engine has no ignition', 'The RAT cannot power two FADECs', 'Both masters ON at once locks the starters'],
        'Trying both together starves both starters and both relights fail.')
    ],
    sts: { left: [['MIN RAT SPEED.....140 KT', 'c'], ['MAX SPEED.......320/.77', 'c'], ['MAX BRK PR.......1000 PSI', 'c'], ['MANEUVER WITH CARE', 'c'], ['FUEL GRVTY FEED', 'c'], ['AVOID NEGATIVE G FACTOR', 'c'], ['', 'c'],
      [' -FOR LDG.....USE FLAP 2', 'c'], [' .WHEN CONF 2 AND VAPP:', 'w'], [' -L/G GRVTY EXTN....AS RQRD', 'c'], ['', 'c'],
      ['ALTN LAW : PROT LOST', 'g'], ['WHEN L/G DN : DIRECT LAW', 'g'], ['BRK Y ACCU PR ONLY', 'g'], ['SLATS SLOW', 'g'], ['FLS LIMITED TO F-APP + RAW', 'g']],
      inop: ['G+Y HYD', 'R AIL', 'IR 2+3', 'ELAC 2', 'YAW DAMPER', 'A/THR', 'F/CTL PROT', 'REVERSER 1+2', 'RA 1+2', 'SEC 2+3', 'A/CALL OUT', 'FUEL PUMPS', 'STABILIZER', 'ADR 2+3', 'SPLR 1+2+4+5', 'FLAPS', 'AP 1+2', 'ANTI SKID', 'N/W STEER', 'L/G RETRACT', 'AUTO BRK', 'CAB PR 1+2', 'CAT 2', 'PACK 1+2'] },
    statusQ: Q('At landing gear extension, what happens to the flight controls?', 'They revert to direct law in pitch as well as in roll', ['They stay in alternate law', 'The autopilot takes over', 'The flaps extend by themselves'],
      'That is why the STATUS asks for the gear only in CONF 2 and at VAPP: the aircraft is then already trimmed for the approach.')
  };
  // DRAFT END all-eng-fail
  // DRAFT BEGIN engine-malfunctions
  var ENGINE_MALFUNCTIONS_ENGM1 = ['ENGPED', 'ENG MASTER 1', 1];
  // Source: FCOM PRO-ABN-ENG (Nov 2021) [QRH] ENG 1(2) STALL (in-flight, abnormal-parameters branch); the ENG SHUT DOWN procedure and its STATUS/INOP lines are not in this slice, they stay as drafted
  DRILLS['engine-malfunctions'] = {
    title: 'ENG 1 STALL', name: 'ENGINE MALFUNCTIONS (ENG 1 STALL)', sysWord: 'ENG', level: 2, sd: 'ENG', phase: 'Cruise · FL350',
    brief: 'FCOM: In cruise, engine 1 stalls. There are bangs, N1 and EGT swing, and the engine does not recover.',
    learn: ['A stall is a disturbed airflow in the compressor. The usual signs are bangs, a rise in EGT, and N1 or N2 that fluctuate or fall.',
      'Idle often lets the stall clear. If the parameters stay abnormal at idle, the engine is shut down so it cannot be damaged further.',
      'The thrust lever and the ENG MASTER are critical actions: the PF and PM check together that they have the right engine before moving them.'],
    setup: function (s) { var e = s.eng[0]; e.n1 = 61; e.n2 = 78; e.egt = 905; e.vib1 = 3.4; e.vib2 = 4.1; e.ff = 780; },
    memo: [],
    steps: [
      MASTER,
      A('THR LEVER 1', 'IDLE', THR1, { pos: 'IDLE', hint: 'Pedestal, thrust levers: engine 1 lever back to IDLE.',
        why: 'Idle takes the load off the compressor, and the stall may clear.' }),
      Q('Why is the thrust lever brought back to idle first?', 'It reduces the load on the compressor so the stall can clear', ['It shuts the fuel valves of the engine', 'It stops the autothrust from disconnecting', 'It resets the FADEC'],
        'Idle lowers airflow demand and fuel flow. If the parameters return to normal, the engine can be kept running. Only an ENG MASTER OFF closes the fuel valves.'),
      N('ENG 1 PARAMETERS.....CHECK', 'c'),
      N('.IF ABNORMAL ENG PARAMETERS :', 'w'),
      A('ENG MASTER 1', 'OFF', ENGINE_MALFUNCTIONS_ENGM1, { pos: 'OFF', hint: 'Pedestal, ENG panel: lift the lever and put ENG MASTER 1 to OFF, after the PF and PM confirm engine 1.',
        fx: function (s) { var e = s.eng[0]; e.running = false; e.master = false; e.n1 = 14; e.n2 = 22; e.egt = 380; e.ff = 0; e.vib1 = 0; e.vib2 = 0; },
        why: 'The fuel valves close and the engine winds down.' }),
      Q('Before the ENG MASTER is moved, what must the crew do?', 'Both pilots confirm the affected engine', ['Declare MAYDAY and wait for ATC', 'Push the ENG 1 FIRE pushbutton first', 'Set the mode selector to IGN'],
        'The wrong engine shut down is a classic accident cause, so the thrust lever and ENG MASTER need a cross-check by both pilots.')
    ],
    sts: { left: [['CAT 3 SINGLE ONLY', 'g'], ['', 'c'], ['ONE ENGINE OUT: PLAN APPR AND LDG', 'c']], inop: ['ENG 1 BLEED', 'GEN 1', 'REVERSER 1', 'A/THR'] },
    statusQ: Q('What does the flight crew need to plan for now?', 'A one-engine-out approach and landing', ['A normal two-engine approach', 'An immediate ditching', 'A flapless landing'],
      'With engine 1 shut down the aircraft flies and lands on engine 2; plan the drift down, the single-engine approach and a go-around with one engine.')
  };
  // DRAFT END engine-malfunctions
  // DRAFT BEGIN abn-non-std-eng-start
  var ABN_NON_STD_ENG_START_M2 = ['ENGPED', 'ENG MASTER 2', 1], ABN_NON_STD_ENG_START_MAN2 = ['MANSTART', 'ENG 2', 1];
  DRILLS['abn-non-std-eng-start'] = {
    title: 'ENG 2 START FAULT', name: 'ABN/NON-STD ENG START', sysWord: 'ENG', level: 2, sd: 'ENG', phase: 'Ground · engine 2 start',
    brief: 'DRAFT (not checked against the FCOM): Starting engine 2 on the ground. Light-up comes, but the EGT climbs towards the start limit and N2 stalls. The FADEC aborts the start and ENG 2 START FAULT appears.',
    learn: [
      'The FADEC watches every automatic start. If it sees a hot start, a hung start or no light-up, it can cut the fuel and abort the start by itself.',
      'On the A320 the EGT amber limit also marks the start limit; the red zone is the redline. Abnormal EGT behaviour during a start is the crew\'s clue to a problem.',
      'A tailpipe fire is not seen by the fire detection loops: it shows only as an EGT that rises abnormally or does not fall after shutdown.',
      'Fuel left in the engine makes a second attempt riskier, so the engine is ventilated (dry cranked) before anything else is tried.'
    ],
    setup: function (s) {
      s.onGround = true; s.alt = 0; s.phaseLabel = 'GND'; s.ign = true;
      var e = s.eng[1]; e.running = false; e.master = true; e.n1 = 6; e.n2 = 22; e.egt = 735; e.ff = 0; e.oilP = 20;
    },
    steps: [
      MASTER,
      Q('The start is going wrong. What does the abnormal EGT behaviour in a start point to?', 'A hot or hung start, with a risk of overtemperature', ['A failed fire detection loop', 'A normal start on a hot day', 'A low oil quantity'],
        'An EGT that races towards the limit while N2 stalls shows excess fuel or too little airflow. The FADEC aborts the start on its own, but the crew must still follow the procedure.'),
      A('ENG MASTER 2', 'OFF', ABN_NON_STD_ENG_START_M2, { pos: 'OFF', fx: function (s) { var e = s.eng[1]; e.master = false; e.egt = 600; e.n2 = 14; }, why: 'Closes the fuel valves so no more fuel goes to the engine, and resets the FADEC.' }),
      A('ENG MODE SEL', 'CRANK', ENG_MODE, { pos: 'CRANK', fx: function (s) { s.ign = false; }, why: 'Crank mode motors the engine with no ignition, so air can clear the fuel and cool the core.' }),
      A('ENG 2 MAN START', 'ON', ABN_NON_STD_ENG_START_MAN2, { why: 'Opens the start valve: the engine is dry cranked and ventilated.', fx: function (s) { var e = s.eng[1]; e.n2 = 20; e.egt = 350; } }),
      Q('Why is the engine dry cranked after the aborted start?', 'To blow out unburnt fuel and vapour and to cool the engine', ['To test the ignition system', 'To start the engine on the second igniter', 'To bring the oil pressure up'],
        'Residual fuel in the chamber or tailpipe can burn on a second attempt. Air through the engine clears it and cools the hot section.'),
      Q('How would the crew notice a tailpipe fire?', 'By an abnormal EGT rise in the start, or EGT not falling after shutdown', ['By the red ENG FIRE warning', 'By the FIRE pushbutton lighting', 'By a smoke warning in the cargo hold'],
        'The fire loops sit in the nacelle, not in the core. A tailpipe fire is spotted from the EGT, or reported by ground staff or ATC.')
    ],
    sts: { left: [['MAN START: DO NOT RESTART', 'c'], ['BEFORE ENGINE COOLED', 'c']], inop: [] },
    statusQ: Q('After a start abort, what is done before a new start attempt?', 'The engine is ventilated and the cause is considered', ['The ENG MASTER is left ON to retry at once', 'The FADEC is reset by pulling its breaker', 'Nothing: a second try is always safe'],
      'The engine must be cleared of residual fuel and allowed to cool; a second attempt right away raises the risk of a hot start or tailpipe fire.')
  };
  // DRAFT END abn-non-std-eng-start
  // DRAFT BEGIN c-b-tripped
  // Source: FCOM PRO-ABN-ELEC (Nov 2021) [QRH] C/B TRIPPED (reset rules); the E/WD lines, SD and STATUS are not in the FCOM text: still to come from the owner's screenshots
  DRILLS['c-b-tripped'] = {
    title: 'C/B TRIPPED', sysWord: 'C/B', level: 2, sd: 'ELEC', phase: 'Cruise · FL350',
    brief: 'In cruise, a monitored (green-collared) circuit breaker pops and the ECAM shows C/B TRIPPED. There is no failure of its own to fly: the crew finds the breaker on the aft overhead panel and decides whether a reset is allowed.',
    learn: ['A circuit breaker opens on an overcurrent to protect the wiring from heat or a short circuit. Only the green-collared ones are watched by the ECAM; a black-collared breaker can pop with no alert at all.',
      'Re-closing a breaker is not the same as switching a system off and on. It cuts and restores the power, so it reloads the equipment and can hide a wiring fault or start a fire again.',
      'In flight, a tripped breaker is left alone unless the captain judges that closing it is needed to continue the flight safely, and then only one attempt is made. On the ground, never close a fuel pump breaker; any other one only in agreement with maintenance and once the cause is known. Never close one that popped together with smoke, a burning smell or a fire warning.'],
    setup: function (s) { s.elec.dcEss = true; },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      N('ON OVHD PANEL :', 'w'),
      N('ROW D : PITOT 1 (D2)'),
      T('Open the aft overhead circuit breaker panel to find the breaker.', { panel: 'CB' },
        'The aft overhead panel holds the breakers in rows HA to A and columns 1 to 14. Rows and columns are the address the ECAM quotes.'),
      Q('In flight, when may the crew close a tripped breaker?', 'Only if the captain judges it necessary for the safe continuation of the flight, and just once', ['Always, at once, to clear the alert', 'Twice, with a minute between attempts', 'Never, even if the flight depends on it'],
        'The default is to leave it open. A single attempt is allowed only when the captain decides the system is needed to carry on safely.'),
      Q('The breaker popped with a burning smell in the cabin. What do you do?', 'Leave it open and handle the smoke, never reset it', ['Reset it once to see if the smell goes away', 'Reset it twice, then leave it', 'Reset it after pulling the neighbouring breakers'],
        'An overload with a burning smell points to a real wiring fault. Closing the breaker again could restart the heating and make the fire worse.'),
      Q('Which breakers are watched by the ECAM?', 'Only the green-collared ones', ['All of them on the aft overhead panel', 'Only those in the avionics bay', 'Only the ones feeding the engines'],
        'A black-collared breaker can open with no alert, which is why the colour of the collar matters when you look for the cause.'),
      Q('On the ground, which tripped breaker must never be closed again?', 'The breaker of a fuel pump, of any tank', ['The breaker of a galley oven', 'The breaker of a cabin reading light', 'Any breaker on the aft overhead panel'],
        'A fuel pump running on a fault inside a tank is an ignition risk. Other breakers can be closed on the ground only in agreement with maintenance and once the cause is known.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS', sts: { left: [], inop: [] },
        text: 'STATUS is shown. Nothing is listed unless the open breaker took a system with it.', note: 'ECAM alert cleared. STATUS is shown.',
        q: Q('After C/B TRIPPED is cleared, what must the crew still remember?', 'The breaker is still open and its system may be lost', ['The breaker closes itself on landing', 'The alert comes back every minute', 'Nothing: the system is back'],
          'CLR only removes the message. The system behind the breaker stays unpowered until maintenance deals with it.') }
    ]
  };
  // DRAFT END c-b-tripped
  // FCOM BEGIN elec-a (FCOM PRO-ABN-ELEC, Nov 2021): the ELEC alerts AC BUS 1 to DC BUS 2
  var ELECA_ACESS = ['ELEC', 'AC ESS\nFEED', 1], ELECA_APUGEN = ['ELEC', 'APU\nGEN', 1], ELECA_BAT1 = ['ELEC', 'BAT 1', 1], ELECA_ATC = ['ATC', 'ATC SYS', 1], ELECA_AIRDATA = ['SWITCHING', 'AIR DATA', 1];
  // Source: FCOM PRO-ABN-ELEC (Nov 2021) ELEC AC BUS 1 FAULT; INOP SYS lines, secondary failures (*AVNCS VENT, *HYD, *FUEL, *F/CTL) and the ENG 1 EPR MODE FAULT (IAE only) still to come from the owner's screenshots
  DRILLS['elec-ac-bus1'] = {
    title: 'ELEC AC BUS 1 FAULT', sysWord: 'ELEC', level: 2, sd: 'ELEC', phase: 'Cruise · FL350',
    brief: 'FCOM: In cruise, AC bus 1 is no longer supplied. On this aircraft the AC ESS bus switches to AC bus 2 by itself, so the avionics ventilation is the only thing to configure.',
    learn: ['AC bus 1 normally feeds the AC ESS bus and, through TR 1, the DC ESS bus. Without the automatic switching, both essential buses would be lost with it.',
      'With the avionics fans short of power, the ventilation is put in its closed circuit: the air conditioning adds air to the avionics air instead.',
      'Because the failure changes how the aircraft flies and burns fuel, the fuel predictions of the FMS cannot be trusted.'],
    setup: function (s) { s.elec.ac[0] = false; s.elec.acEssFeed = 'altn'; },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      A('BLOWER', 'OVRD', BLOWER, { hint: 'Overhead VENTILATION panel: BLOWER to OVRD.', why: 'The avionics ventilation goes to its closed circuit, with air conditioning air added.' }),
      N('FUEL CONSUMPT INCRSD'),
      N('FMS PRED UNRELIABLE'),
      Q('Why does the ECAM add FMS PRED UNRELIABLE?', 'The failure changes the aircraft performance, so the predicted fuel and times are not valid', ['The FMGCs have lost their data base', 'The GPS signal is lost', 'The fuel quantity indication is lost'],
        'The crew ignores the FMS fuel predictions and uses the fuel penalty factor from the QRH table instead.')
    ],
    seq: [
      { lines: [N('WHEEL N.W. STEER FAULT', 'a', { word: 'WHEEL' })], memo: [], sd: 'ELEC',
        text: 'The associated procedure WHEEL N.W. STEER FAULT follows: nose wheel steering is lost with the bus.', note: 'AC BUS 1 FAULT cleared. The associated alert is shown.' },
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [['LDG DIST PROC......APPLY', 'c'], ['FUEL CONSUMPT INCRSD', 'c'], ['FMS PRED UNRELIABLE', 'c'], ['CAB ZONE AT FIXED TEMP', 'g'], ['SLATS SLOW', 'g'], ['CAT 2 ONLY', 'g']], inop: [] },
        text: 'STATUS: the landing distance procedure applies, with the other lines listed. The INOP SYS list is shown by the owner\'s screenshots later.', note: 'All alerts cleared. STATUS is shown.',
        q: Q('Why is CAT 2 ONLY on STATUS?', 'Some systems needed for an autoland are lost with the bus', ['The runway lights are lost', 'The ILS is lost', 'The crew oxygen is lost'],
          'With these systems out, the aircraft cannot be used for CAT 3 approaches, only for CAT 2 or worse.') }
    ]
  };
  // Source: FCOM PRO-ABN-ELEC (Nov 2021) ELEC AC BUS 2 FAULT; the ATC/XPDR line is a note (SYS 1 is already selected); INOP SYS lines and secondary failures (*AVNCS VENT, *FUEL) still to come from the owner's screenshots
  DRILLS['elec-ac-bus2'] = {
    title: 'ELEC AC BUS 2 FAULT', sysWord: 'ELEC', level: 2, sd: 'ELEC', phase: 'Cruise · FL350',
    brief: 'FCOM: In cruise, AC bus 2 is no longer supplied. The avionics extract fan is lost, so the ventilation is put in the closed circuit, and the transponder stays on system 1.',
    learn: ['AC bus 2 feeds the F/O side and the second system of many units: ADR 2, FWC 2, LGCIU 2, the yellow electric pump and one transponder.',
      'The extract fan of the avionics ventilation loses its supply, so the extract is overridden and the air conditioning adds air to the avionics air.',
      'The transponder is kept on system 1 because system 2 is on the failed bus.'],
    setup: function (s) { s.elec.ac[1] = false; },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      A('EXTRACT', 'OVRD', EXTRACT, { hint: 'Overhead VENTILATION panel: EXTRACT to OVRD.', why: 'The avionics ventilation goes to its closed circuit, with air conditioning air added.' }),
      N('ATC/XPDR..............SYS 1'),
      Q('Why is the transponder kept on SYS 1?', 'Transponder 2 is supplied by the failed AC bus 2', ['Transponder 1 has the better range', 'SYS 2 is reserved for the F/O', 'It is the only one that works with TCAS'],
        'After a bus loss, always use the unit that is still supplied; the ATC panel selector shows which system is in use.')
    ],
    seq: [
      { lines: [N('L/G LGCIU 2 FAULT', 'a', { word: 'L/G' })], memo: [], sd: 'ELEC',
        text: 'The associated procedure L/G LGCIU 2 FAULT follows: LGCIU 2 is on the failed bus.', note: 'AC BUS 2 FAULT cleared. The associated alert is shown.' },
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [['ENG 2 APPR IDLE ONLY', 'g'], ['PACK 2 AT FIXED TEMP', 'g'], ['FLS: F-APP+RAW ONLY', 'g']], inop: [] },
        text: 'STATUS: engine 2 stays at approach idle only, and pack 2 gives a fixed temperature. The INOP SYS list comes later from the owner\'s screenshots.', note: 'All alerts cleared. STATUS is shown.',
        q: Q('What happens to the temperature of pack 2 here?', 'The pack 2 controller is lost, so the pack anti-ice valve holds its outlet at a fixed temperature', ['Pack 2 shuts down', 'The temperature follows the cockpit selector', 'The trim air valves close'],
          'The outlet settles between about 5 and 30 degrees C within a few minutes, and the cabin temperature is no longer controlled in the normal way.') }
    ]
  };
  // Source: FCOM PRO-ABN-ELEC (Nov 2021) ELEC AC ESS BUS FAULT; INOP SYS list from the FCOM (items on the failed bus), colours to be checked against the owner's screenshots
  DRILLS['elec-ac-ess-bus-fault'] = {
    title: 'ELEC AC ESS BUS FAULT', sysWord: 'ELEC', level: 2, sd: 'ELEC', phase: 'Cruise · FL350',
    brief: 'FCOM: In cruise, the AC ESS bus is lost. Switch its feed to AC bus 2, and move the transponder to system 2.',
    learn: ['The AC ESS bus is normally fed from AC bus 1. The AC ESS FEED pushbutton in ALTN changes the supply to AC bus 2.',
      'Even with the feed changed, STATUS still lists items on the Captain side (ADR 1, the CAPT PFD and ND, ATC 1) as inoperative.',
      'The transponder follows the working side: after the feed change, SYS 2 is selected.'],
    setup: function (s) { s.elec.acEss = false; },
    lights: [ELECA_ACESS],
    memo: [],
    steps: [
      MASTER,
      A('AC ESS FEED', 'ALTN', ELECA_ACESS, { clears: true, fx: function (s) { s.elec.acEss = true; s.elec.acEssFeed = 'altn'; }, hint: 'Overhead ELEC panel: AC ESS FEED to ALTN.', why: 'AC bus 2 now supplies the AC ESS bus and, through the transformer rectifier, the DC ESS bus.' }),
      Q('What does AC ESS FEED to ALTN do?', 'It supplies the AC ESS bus from AC bus 2', ['It supplies it from the emergency generator', 'It supplies it from the batteries', 'It shuts the AC ESS bus down for good'],
        'ALTN changes the source from AC bus 1 to AC bus 2, so everything that can be restored comes back.'),
      A('ATC/XPDR', 'SYS 2', ELECA_ATC, { pos: '2', hint: 'Pedestal ATC panel: ATC SYS selector to 2.', why: 'Transponder 1 is on the lost bus.' })
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [], inop: ['ADR 1', 'CAPT PITOT', 'SDAC 1', 'GPWS', 'RUD TRIM 1', 'LS 1', 'CAPT AOA', 'FWC 1', 'GPWS TERR', 'RUD TRV LIM 1', 'ATC 1', 'GPS 1', 'CAT 2', 'DMC 1', 'YAW DAMPER 1', 'GLS AUTOLAND'] },
        text: 'STATUS: the INOP SYS column lists what stays lost. The FCOM warns that only part of this list may be lost if just a sub bus failed.', note: 'All alerts cleared. STATUS is shown.',
        q: Q('Why can a smaller part of the INOP SYS list be lost?', 'The failure may be on a sub bus only, so only some of the listed items are off', ['The list is for a different aircraft type', 'The crew can restore items with the CLR key', 'Only the Captain-side items count'],
          'The alert comes on when the bus is unsupplied; a sub bus fault gives the same message with fewer systems out.') }
    ]
  };
  // Source: FCOM PRO-ABN-ELEC (Nov 2021) ELEC AC ESS BUS ALTN (crew awareness; no STATUS in the FCOM) and ELEC AC ESS BUS SHED
  DRILLS['elec-ac-ess-bus-alt'] = {
    title: 'ELEC AC ESS BUS ALTN', sysWord: 'ELEC', level: 2, sd: 'ELEC', phase: 'Cruise · FL350',
    brief: 'FCOM: In cruise, the AC ESS bus is fed from AC bus 2 although the AC ESS FEED pushbutton is on normal. No action: crew awareness.',
    learn: ['This alert comes when the AC ESS bus has changed to AC bus 2 by itself, with the pushbutton still at NORM.',
      'It follows a loss of AC bus 1 on aircraft with automatic AC ESS feed switching.',
      'It is the same state as selecting ALTN yourself, only the crew did not do it.'],
    setup: function (s) { s.elec.ac[0] = false; s.elec.acEssFeed = 'altn'; },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      Q('What does the alert tell the crew?', 'The AC ESS bus is being fed from AC bus 2 although the pushbutton is on NORM', ['AC bus 2 has failed', 'The emergency generator is running', 'The AC ESS bus is lost'],
        'Nothing is lost: the aircraft switched to the other supply by itself and the crew only has to know it.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS', sts: { left: [], inop: [] },
        text: 'STATUS is normal: the FCOM shows nothing for this alert.', note: 'ECAM alert cleared. STATUS is shown.',
        q: Q('Which bus must now be watched?', 'AC bus 2, since it is now the only supply of the essential buses', ['AC bus 1, which has recovered', 'The DC BAT bus only', 'The galley bus'],
          'With AC bus 1 out, any further loss on AC bus 2 would put the aircraft on the emergency generator.') }
    ]
  };
  DRILLS['elec-ac-ess-bus-shed'] = {
    title: 'ELEC AC ESS BUS SHED', sysWord: 'ELEC', level: 2, sd: 'ELEC', phase: 'Cruise · FL350',
    brief: 'FCOM: In cruise, the AC SHED ESS bus is not supplied. Move the transponder to system 2.',
    learn: ['The AC SHED ESS bus hangs below the AC ESS bus and is dropped first when power is short.',
      'ATC 1 is on it, so the transponder is changed to system 2.',
      'The captain\'s angle of attack probe and its heating are also off this bus.'],
    setup: function (s) { return s; },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      A('ATC/XPDR', 'SYS 2', ELECA_ATC, { pos: '2', hint: 'Pedestal ATC panel: ATC SYS selector to 2.', why: 'Transponder 1 is on the shed bus.' }),
      Q('Why select SYS 2 on the transponder?', 'Transponder 1 is lost with the shed bus', ['Transponder 2 has the stronger signal', 'SYS 1 is for the ground only', 'To keep TCAS working'],
        'With the shed bus unsupplied, the unit on it stops replying, so the other one is used.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [], inop: ['CAPT AOA', 'ATC 1'] },
        text: 'STATUS: the captain\'s AOA and transponder 1 are inoperative. The FCOM also lists MCDU 1, CVR and DME 1 among the other items that may be lost.', note: 'All alerts cleared. STATUS is shown.',
        q: Q('Which other pilot-side item is lost on the shed bus?', 'The captain\'s angle of attack probe heating', ['The F/O\'s pitot probe', 'The blue hydraulic pump', 'The APU generator'],
          'The heating of the Captain\'s AOA probe is on this bus, so the probe stays unheated.') }
    ]
  };
  // Source: FCOM PRO-ABN-ELEC (Nov 2021) ELEC APU GEN FAULT; MAIN GALLEY is also INOP when only one generator is operating
  DRILLS['elec-apu-gen-fault'] = {
    title: 'ELEC APU GEN FAULT', sysWord: 'ELEC', level: 2, sd: 'ELEC', phase: 'Cruise · FL350',
    brief: 'FCOM: With the APU running, its generator trips. The generator is reset once, and switched off if the reset fails.',
    learn: ['The alert comes when the generator control unit trips the APU generator, or when the line contactor is open with the pushbutton ON.',
      'Off then on resets the control unit. If the fault comes back, the generator stays off.',
      'With both engine generators running the aircraft loses nothing but a spare; with only one generator the main galley is lost too.'],
    setup: function (s) { s.elec.apu = true; s.elec.apuGen = false; },
    lights: [ELECA_APUGEN],
    memo: [],
    steps: [
      MASTER,
      A('APU GEN', 'OFF THEN ON', ELECA_APUGEN, { reset: true, sel: false, hint: 'Overhead ELEC panel: APU GEN OFF, then ON again.', why: 'The reset tries to restore the generator control unit.' }),
      Q('What does OFF then ON do on the generator pushbutton?', 'It resets the generator control unit', ['It restarts the APU', 'It transfers the load to the engine generators', 'It clears the FAULT light for good'],
        'If the trip was a one-off, the generator comes back. If it trips again, it stays off.'),
      N('.IF UNSUCCESSFUL :', 'w'),
      A('APU GEN', 'OFF', ELECA_APUGEN, { clears: true, hint: 'Overhead ELEC panel: APU GEN OFF.', why: 'The failed generator is taken off line.' })
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS', sts: { left: [], inop: ['APU GEN'] },
        text: 'STATUS: the APU generator is inoperative.', note: 'All alerts cleared. STATUS is shown.',
        q: Q('When would MAIN GALLEY also be lost?', 'When only one generator is operating', ['Whenever the APU runs', 'Whenever BAT 1 is off', 'Only on the ground'],
          'The galley is shed automatically if one generator has to feed both sides.') }
    ]
  };
  // Source: FCOM PRO-ABN-ELEC (Nov 2021) ELEC BAT 1(2) FAULT, ELEC BAT 1(2) OFF and ELEC BCL 1(2) FAULT (crew awareness; STATUS lines from the FCOM, to be checked against the owner's screenshots)
  DRILLS['elec-bat-fault'] = {
    title: 'ELEC BAT 1 FAULT', sysWord: 'ELEC', level: 2, sd: 'ELEC', phase: 'Cruise · FL350',
    brief: 'FCOM: In cruise, the charging current of battery 1 rises at an abnormal rate. The battery contactor opens by itself. No action: crew awareness.',
    learn: ['The battery charge limiter opens the battery contactor when the charge current climbs too fast, so the battery protects itself.',
      'The FAULT light shows on the BAT pushbutton, but no action is asked.',
      'Without the battery connected, the APU cannot be started on batteries.'],
    setup: function (s) { return s; },
    lights: [ELECA_BAT1],
    memo: [],
    steps: [
      MASTER,
      Q('What does the aircraft do about the abnormal charge current?', 'The battery charge limiter opens the battery contactor by itself', ['The crew must pull the battery breaker', 'The generator is shed', 'The APU shuts down'],
        'The protection is automatic. The crew only notes it, and the battery stays isolated.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS', sts: { left: [['APU BAT START NOT AVAIL', 'g']], inop: ['BAT 1'] },
        text: 'STATUS: the battery is off, so a battery start of the APU is not available.', note: 'ECAM alert cleared. STATUS is shown.',
        q: Q('What does APU BAT START NOT AVAIL mean?', 'The APU cannot be started on batteries; it needs the generators', ['The APU is on fire', 'The APU bleed is lost', 'The APU fuel pump is off'],
          'An APU start needs battery power, and one battery has been taken out.') }
    ]
  };
  DRILLS['elec-bat-off'] = {
    title: 'ELEC BAT 1 OFF', sysWord: 'ELEC', level: 2, sd: 'ELEC', phase: 'Cruise · FL350',
    brief: 'FCOM: A BAT pushbutton is at OFF with no failure detected. The alert is for crew awareness only.',
    learn: ['The alert comes when a BAT pushbutton is set to OFF and nothing else is wrong.',
      'OFF opens the battery line contactor; the hot bus stays powered.',
      'Like the other battery alerts, it takes away the battery start of the APU.'],
    setup: function (s) { return s; },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      T('Open the overhead ELEC panel to see the battery pushbuttons.', { panel: 'ELEC' },
        'The BAT 1 and BAT 2 pushbuttons are side by side, between the two battery voltage readouts.'),
      Q('When does ELEC BAT 1 OFF come on?', 'When the pushbutton is at OFF and no failure is detected', ['Only when the battery is flat', 'When the charge current is too high', 'When the DC BAT bus is lost'],
        'A real battery failure gives BAT FAULT instead. OFF is only a selection.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS', sts: { left: [['APU BAT START NOT AVAIL', 'g']], inop: [] },
        text: 'STATUS: APU BAT START NOT AVAIL.', note: 'ECAM alert cleared. STATUS is shown.' }
    ]
  };
  DRILLS['elec-bcl-fault'] = {
    title: 'ELEC BCL 1 FAULT', sysWord: 'ELEC', level: 2, sd: 'ELEC', phase: 'Cruise · FL350',
    brief: 'FCOM: In cruise, battery charge limiter 1 fails. No action: crew awareness.',
    learn: ['Each battery has a charge limiter that controls its charging and protects it.',
      'With the limiter failed, the battery charge is not controlled; the aircraft carries on and the crew only notes the alert.',
      'The APU cannot be started on batteries with this failure.'],
    setup: function (s) { return s; },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      Q('What does a BCL fault take away from the crew?', 'The battery start of the APU', ['The generators', 'The AC ESS bus', 'The brake accumulator'],
        'The limiter is part of the battery charging and the APU start depends on it.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS', sts: { left: [['APU BAT START NOT AVAIL', 'g']], inop: ['BCL 1'] },
        text: 'STATUS: the limiter is inoperative and the battery start of the APU is not available.', note: 'ECAM alert cleared. STATUS is shown.' }
    ]
  };
  // Source: FCOM PRO-ABN-ELEC (Nov 2021) ELEC DC BAT BUS FAULT (crew awareness); the ECB footnote and the other INOP items are in the FCOM
  DRILLS['elec-dc-bat-bus'] = {
    title: 'ELEC DC BAT BUS FAULT', sysWord: 'ELEC', level: 2, sd: 'ELEC', phase: 'Cruise · FL350',
    brief: 'FCOM: In cruise, the DC BAT bus is not supplied. No action: crew awareness.',
    learn: ['The DC BAT bus supplies items such as the APU ECB, the APU fire detection and the cargo fire extinguishing.',
      'The aircraft keeps its normal AC and DC supplies; the loss is on the equipment that hangs on this bus.',
      'A sub bus failure may give the same alert with only part of the list lost.'],
    setup: function (s) { return s; },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      Q('Which APU function is lost with the DC BAT bus?', 'The APU fire detection', ['The APU bleed valve', 'The APU door', 'The APU gauge on the overhead panel'],
        'The ECB is not supplied and the fire detection of the APU goes with it, so the APU should not be used.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS', sts: { left: [['APU BAT START NOT AVAIL', 'g']], inop: ['APU FIRE DET'] },
        text: 'STATUS: the APU electronic control box is no longer supplied.', note: 'ECAM alert cleared. STATUS is shown.' }
    ]
  };
  // Source: FCOM PRO-ABN-ELEC (Nov 2021) ELEC DC BUS 1 FAULT; secondary failure *AVNCS VENT and INOP SYS colours still to come from the owner's screenshots
  DRILLS['elec-dc-bus1'] = {
    title: 'ELEC DC BUS 1 FAULT', sysWord: 'ELEC', level: 2, sd: 'ELEC', phase: 'Cruise · FL350',
    brief: 'FCOM: In cruise, DC bus 1 is lost. Both the blower and the extract fan of the avionics ventilation are put to OVRD.',
    learn: ['DC bus 1 takes the blower fan of the avionics ventilation with it, so both fans are overridden.',
      'The air conditioning then supplies the avionics ventilation, which is exhausted overboard.',
      'The Captain-side window heat, the left windshield heat and one set of brake system equipment are among the items lost.'],
    setup: function (s) { s.elec.dc[0] = false; },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      A('BLOWER', 'OVRD', BLOWER, { hint: 'Overhead VENTILATION panel: BLOWER to OVRD.', why: 'The failed blower fan is overridden.' }),
      A('EXTRACT', 'OVRD', EXTRACT, { hint: 'Overhead VENTILATION panel: EXTRACT to OVRD.', why: 'The extract fan is put to override too.' }),
      Q('How are the avionics cooled after the two OVRD selections?', 'By air from the air conditioning, which is exhausted overboard', ['By ram air through the nose', 'By the cargo fans', 'They are not cooled at all'],
        'The ventilation no longer recirculates: the air conditioning gives the flow and it is dumped outside.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [['CAB ZONE AT FIXED TEMP', 'g'], ['CAT 3 SINGLE ONLY', 'g']],
          inop: ['ACP 3', 'L WSHLD HEAT', 'CAPT STAT heat', 'L WNDW HEAT', 'AVNCS VENT', 'GALLEY FAN', 'REVERSER 1', 'PACK 1 REGUL', 'BRAKES SYS 1', 'CAT 3 DUAL', 'STBY STAT heat', 'CTR TK PUMP 1', 'GND COOL', 'LAV DET'] },
        text: 'STATUS: the cabin zone temperature goes to a fixed value, and only CAT 3 single can be used.', note: 'All alerts cleared. STATUS is shown.',
        q: Q('Why is the cabin zone temperature fixed?', 'The primary zone controller channel, the galley fan and the pack 1 controller are lost', ['The trim air valves are open', 'The cockpit selector is stuck', 'The ram air is open'],
          'These losses all come from DC bus 1, so the temperature is held at a set value.') }
    ]
  };
  // Source: FCOM PRO-ABN-ELEC (Nov 2021) ELEC DC BUS 2 FAULT (DC ESS bus not failed); the DC ESS branch, INOP SYS list and secondary failures (*CAB PRESS, *FUEL, *WHEEL, *F/CTL) still to come from the owner's screenshots
  DRILLS['elec-dc-bus2'] = {
    title: 'ELEC DC BUS 2 FAULT', sysWord: 'ELEC', level: 2, sd: 'ELEC', phase: 'Cruise · FL350',
    brief: 'FCOM: In cruise, DC bus 2 is lost. The air data source goes to F/O 3 and the barometric reference is checked, because one FCU channel is gone.',
    learn: ['DC bus 2 feeds the F/O side and many second units: FAC 2, ELAC 2, SEC 2 and 3, FCU 2 and the yellow electric pump.',
      'With one FCU channel lost, the barometric setting on the FCU and the PFD may disagree, so the crew cross-checks them.',
      'If the DC ESS bus is also failed, the gear is extended by gravity: that branch is not shown here.'],
    setup: function (s) { s.elec.dc[1] = false; },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      A('AIR DATA SWTG', 'F/O 3', ELECA_AIRDATA, { pos: 'F/O 3', hint: 'Pedestal SWITCHING panel: AIR DATA selector to F/O 3.', why: 'The F/O side takes its air data from ADR 3.' }),
      N('BARO REF..............CHECK'),
      Q('Why check the BARO REF?', 'One FCU channel is lost, so the FCU and PFD settings may not agree', ['The altimeters are lost', 'The ADRs are all lost', 'The radio altimeter is wrong'],
        'Compare the baro setting on the FCU with the one on the PFD before relying on either.'),
      N('FUEL CONSUMPT INCRSD'),
      N('FMS PRED UNRELIABLE')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [['LDG DIST PROC......APPLY', 'c'], ['FUEL CONSUMPT INCRSD', 'c'], ['FMS PRED UNRELIABLE', 'c'], ['ENG 2 APPR IDLE ONLY', 'g'], ['BOTH PFD ON SAME FAC', 'g'], ['PACK 2 AT FIXED TEMP', 'g'], ['SLATS/FLAPS SLOW', 'g'], ['CAT 3 SINGLE ONLY', 'g']], inop: [] },
        text: 'STATUS: landing distance procedure, approach idle on engine 2 only, slow slats and flaps, CAT 3 single only. The INOP SYS list comes from the owner\'s screenshots.', note: 'All alerts cleared. STATUS is shown.',
        q: Q('Why BOTH PFD ON SAME FAC?', 'FAC 2 is lost, so both PFDs are fed from FAC 1', ['Both PFDs lose their data', 'The F/O PFD is off', 'ADR 3 feeds both'],
          'FAC 2 is on the failed bus, so a single FAC supplies both sides.') }
    ]
  };
  // FCOM END elec-a
  // DRAFT BEGIN pack-1-2-fault
  var PACK_1_2_FAULT_P1 = ['AIR', 'PACK 1', 1], PACK_1_2_FAULT_P2 = ['AIR', 'PACK 2', 1], PACK_1_2_FAULT_RAM = ['AIR', 'RAM AIR', 1];
  DRILLS['pack-1-2-fault'] = {
    title: 'AIR PACK 1+2 FAULT', sysWord: 'AIR', level: 2, sd: 'BLEED', phase: 'Cruise · FL370',
    brief: 'DRAFT (not checked against the FCOM): Cruising. Both air conditioning packs fail: no conditioned air reaches the cabin, so the pressurisation and ventilation have to be looked after.',
    learn: ['Each pack has its own FAULT light; here both come on together.',
      'With no pack flow, the cabin pressure cannot be held by fresh air: the aircraft goes down to a level where the cabin can be kept safe.',
      'Ram air gives outside air for ventilation, but only when the cabin is low enough and the differential pressure is small.',
      'Both packs lost is a loss of the main source of cabin air, so the crew thinks about the cabin altitude and landing at a suitable airport.'],
    setup: function (s) { s.bleed.packFlow = [false, false]; s.bleed.pack = ['off', 'off']; },
    lights: [PACK_1_2_FAULT_P1, PACK_1_2_FAULT_P2],
    memo: [{ t: 'LAND ASAP', c: 'a' }],
    steps: [
      MASTER,
      A('PACK 1', 'OFF', [PACK_1_2_FAULT_P1], { clears: true, fx: function (s) { s.bleed.pack[0] = 'off'; }, why: 'The faulty pack 1 is shut off.' }),
      A('PACK 2', 'OFF', [PACK_1_2_FAULT_P2], { clears: true, fx: function (s) { s.bleed.pack[1] = 'off'; }, why: 'The faulty pack 2 is shut off as well.' }),
      Q('Why is the aircraft taken down when both packs are lost?', 'No pack flow keeps the cabin up, so the cabin altitude would climb',
        ['Packs only work below FL100', 'To restart the packs', 'To save the bleed air'],
        'The packs are the main supply of air for pressurisation; without them the cabin cannot be held, so the aircraft goes to a level where the cabin is safe.'),
      N('MAX FL...100/MEA', 'c'),
      A('DESCENT', 'INITIATE', FCU_ALT, { opdes: true, hint: 'FCU: turn the ALT knob left to a lower altitude (FL 100 or MEA), then pull it (OP DES).',
        why: 'Descending to FL 100 or the MEA keeps the cabin altitude within limits.' }),
      N('.WHEN BELOW FL 100 AND CAB DP < 1 PSI:', 'w'),
      A('RAM AIR', 'ON', PACK_1_2_FAULT_RAM, { hint: 'Overhead AIR COND panel: lift the guard and press RAM AIR.', why: 'Outside air now ventilates the cabin and cockpit.' }),
      Q('When may RAM AIR be selected ON?', 'Below FL100 and with the differential pressure under 1 PSI', ['Above FL250', 'Only on the ground', 'Only with both engine bleeds off'],
        'Ram air only works when the cabin is nearly at outside pressure: the aircraft must be lower and the differential pressure small, or the outflow valve will open.')
    ],
    seq: [
      { lines: [], memo: [{ t: 'LAND ASAP', c: 'a' }], sd: 'STS',
        sts: { left: [['MAX FL.......100/MEA', 'c'], ['', 'c'], ['RAM AIR.......ON', 'c'], ['', 'c'], ['PACK 1+2', 'a']], inop: ['PACK 1+2'] },
        text: 'STATUS: note the flight level limit and the inoperative packs.', note: 'AIR PACK 1+2 FAULT cleared. Review STATUS.',
        q: Q('What does MAX FL 100/MEA on STATUS ask for?', 'Stay at or below FL100, or the MEA if higher', ['Climb to FL100', 'Stay above FL100', 'Descend to the airport elevation'],
          'It is a ceiling: with no packs the cabin cannot be pressurised normally, so the aircraft stays at FL100 or the MEA, whichever is higher.') }
    ]
  };
  // DRAFT END pack-1-2-fault
  // DRAFT BEGIN bleed-1-2-fault
  // Written from general knowledge (not checked against the FCOM). Safety First 39 (case study, A330 dual bleed loss) used for the cabin-pressure consequences.
  var BLEED_1_2_FAULT_B1 = ['AIR', 'ENG 1\nBLEED', 1], BLEED_1_2_FAULT_B2 = ['AIR', 'ENG 2\nBLEED', 1], BLEED_1_2_FAULT_APUB = ['AIR', 'APU\nBLEED', 1];
  DRILLS['bleed-1-2-fault'] = {
    title: 'AIR ENG 1+2 BLEED FAULT', name: 'BLEED 1+2 FAULT', sysWord: 'AIR', level: 2, sd: 'BLEED', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): in cruise both engine bleed systems fail. No bleed air reaches the packs, so the cabin air supply and pressurisation are at risk.',
    learn: ['Both engine bleed systems have failed: the packs have no air, so pressurisation will be lost unless the APU bleed can take over.',
      'A reset of each bleed is tried first (OFF then ON). If it does not work, the bleed valves are left closed.',
      'The APU bleed can feed the packs and the wing anti-ice in flight, but only up to a limited altitude.',
      'If the cabin altitude climbs towards 9550 ft the CAB PR EXCESS CAB ALT warning comes and an emergency descent is needed.'],
    memo: [{ t: 'AVOID ICING CONDITIONS', c: 'a' }],
    setup: function (s) { s.bleed.engBleed = [false, false]; s.bleed.packFlow = [false, false]; s.bleed.outT = [20, 20]; s.bleed.compT = [60, 60]; },
    lights: [BLEED_1_2_FAULT_B1, BLEED_1_2_FAULT_B2],
    steps: [
      MASTER,
      Q('Both engine bleeds have failed in cruise. What is the main concern?', 'Loss of pack air, and so of cabin pressurisation',
        ['Loss of both engines', 'Loss of hydraulic power', 'Loss of the autopilot'],
        'The packs are fed by the engine bleeds. With none left, the outflow valve can only keep pressure for a short time, so the cabin altitude will rise.'),
      A('ENG 1 BLEED', 'OFF THEN ON', [BLEED_1_2_FAULT_B1], { reset: true, sel: false, hint: 'Overhead AIR COND panel: ENG 1 BLEED OFF, then ON again.', why: 'A reset can clear a fault that was only momentary. Here the FAULT light stays on.' }),
      A('ENG 2 BLEED', 'OFF THEN ON', [BLEED_1_2_FAULT_B2], { reset: true, sel: false, hint: 'Overhead AIR COND panel: ENG 2 BLEED OFF, then ON again.', why: 'The same reset for the other side. It is unsuccessful too.' }),
      N('.IF UNSUCCESSFUL :', 'w'),
      A('ENG 1 BLEED', 'OFF', [BLEED_1_2_FAULT_B1], { clears: true, hint: 'Overhead AIR COND panel: ENG 1 BLEED OFF.', why: 'Closes the bleed valve of the failed system.' }),
      A('ENG 2 BLEED', 'OFF', [BLEED_1_2_FAULT_B2], { clears: true, hint: 'Overhead AIR COND panel: ENG 2 BLEED OFF.', why: 'Closes the bleed valve of the failed system.' }),
      Q('Why are the bleed valves left OFF after an unsuccessful reset?', 'The cause may be a leak or overheat, so the valve stays closed',
        ['To save fuel', 'To cool the packs', 'To keep the crossbleed shut'],
        'A bleed FAULT can come from an overpressure, an overheat or a leak. Leaving the valve closed stops that hot air from entering the aircraft systems.'),
      A('APU (IF AVAIL)', 'START', [APU_MASTER, APU_START], { hint: 'Overhead APU panel: MASTER SW ON, then START.', why: 'The APU is the only bleed source left in flight.' }),
      A('APU BLEED', 'ON', [BLEED_1_2_FAULT_APUB], { hint: 'Overhead AIR COND panel: APU BLEED ON.',
        fx: function (s) { s.bleed.packFlow = [true, true]; s.bleed.outT = [14, 15]; s.bleed.compT = [150, 152]; },
        why: 'The APU bleed air feeds both packs through the crossbleed, which opens in AUTO.' }),
      Q('Both engine bleeds are lost and the APU will not start. What must the crew expect?', 'Cabin altitude will rise: descend, with an emergency descent if the warning comes',
        ['Nothing: the cabin stays pressurised', 'A forced landing at once', 'A higher cruise level'],
        'Without bleed air the cabin cannot be kept pressurised. If CAB PR EXCESS CAB ALT comes, masks on and emergency descent.'),
      N('AVOID ICING CONDITIONS', 'c'),
      N('MAX FL......... 200', 'c')
    ],
    seq: [
      { lines: [], memo: [{ t: 'AVOID ICING CONDITIONS', c: 'a' }], sd: 'STS',
        sts: { left: [['MAX FL.......... 200', 'c'], ['AVOID ICING CONDITIONS', 'c'], ['', 'c'], ['APU BLEED........ USE', 'c']], inop: ['ENG 1 BLEED', 'ENG 2 BLEED', 'WING ANTI ICE'] },
        text: 'STATUS is shown. Review it with the other pilot.', note: 'STATUS is shown.',
        q: Q('Why does the STATUS ask to avoid icing conditions?', 'Wing anti-ice needs bleed air, which is now only available from the APU',
          ['The engines have lost their anti-ice', 'The probes are unheated', 'The windows are not heated'],
          'Wing and engine anti-ice are fed by bleed air. With the engine bleeds lost, WING ANTI ICE is inoperative (INOP SYS), so icing has to be avoided.') }
    ]
  };
  // DRAFT END bleed-1-2-fault
  // DRAFT BEGIN loss-of-braking-mem
  DRILLS['loss-of-braking-mem'] = {
    title: 'LOSS OF BRAKING [MEM]', level: 1, sd: 'WHEEL', phase: 'Landing roll',
    brief: 'DRAFT (not checked against the FCOM): Landing roll on a wet runway. The autobrake was lost and full pedal braking gives no slowing: the aircraft is not stopping. This is a memory-item procedure with no ECAM alert, so the PF calls the actions and the PM confirms them.',
    learn: ['Use this procedure only for a real failure of the braking system, not for a long landing roll on a slippery runway: anti-skid releasing the brakes on a contaminated surface can feel like a loss of braking.',
      'The aim is to move braking to the alternate (yellow) system without anti-skid. Never switch A/SKID & N/W STRG OFF while the pedals are pressed: the wheels would lock at once.',
      'Without anti-skid and nose wheel steering, the pilot must watch the brake pressure and keep it at or below about 1000 PSI, and steer with rudder and differential braking, not the tiller.'],
    setup: function (s) { s.onGround = true; s.alt = 0; s.phaseLabel = ''; },
    steps: [
      N('LOSS OF BRAKING', 'w'),
      Q('When is the LOSS OF BRAKING procedure applied?', 'When the braking system has really failed and the aircraft is not slowing at all', ['Whenever the DECEL light goes out on a wet runway', 'Whenever the landing roll feels long', 'Whenever the autobrake is disarmed by the pedals'],
        'A contaminated runway, with the anti-skid releasing the brakes, can make a normal braking system feel weak. Applying the procedure then can make things worse.'),
      N('REVERSERS.......MAX REV', 'c'),
      Q('What does the PF do first, with the thrust levers?', 'Selects maximum reverse on both engines', ['Selects reverse idle only, to save the tyres', 'Sets idle and leaves the reversers stowed', 'Selects TO GA for a go-around'],
        'Reverse thrust does not depend on the brakes, so it gives the most deceleration while the braking is being recovered. Direction is kept with the rudder.'),
      N('BRAKE PEDALS.......RELEASE', 'c'),
      Q('Why are the brake pedals released before the switch is moved?', 'Moving the switch with the pedals pressed locks the wheels at once', ['The BSCU needs unloaded pedals to reset', 'The alternate brakes only work with the pedals released', 'To let the autobrake take over again'],
        'With the pedals pressed, the alternate pressure arrives all at once and with no anti-skid, so the main wheels lock. Release first, then switch.'),
      T('A/SKID & N/W STRG OFF (main panel, next to the autobrake).', { ctl: ASKID, pos: 'OFF' },
        'Braking moves to the alternate system, with no anti-skid and no nose wheel steering.'),
      N('BRAKE PEDALS.......PRESS', 'c'),
      N('MAX BRK PR.......1000 PSI', 'c'),
      Q('What must the pilot do on the pedals after the switch is OFF?', 'Press progressively and keep the pressure on the triple indicator at or under 1000 PSI', ['Press fully and hold, as the anti-skid is still working', 'Pump them repeatedly to build up pressure', 'Keep them released and use the tiller'],
        'There is no anti-skid now, so the pilot is the anti-skid: too much pressure at speed locks the wheels and may burst the tyres.'),
      N('.IF NO BRAKING', 'w'),
      T('PARKING BRK: short, successive turns ON and OFF (pedestal). Set it ON here.', { ctl: PARK_BRK, pos: 'ON' },
        'The parking brake uses the yellow accumulator, so it gives some braking when the pedals do not. Use short turns so the wheels do not lock.'),
      Q('When the PARKING BRK is used in this procedure, how is it applied?', 'In short, successive movements ON and OFF, not held on', ['Set fully ON and left there', 'Only once the aircraft is below 20 kt', 'Together with the autobrake MAX button'],
        'A held parking brake could lock the wheels and burst the tyres, and it would leave the aircraft with no way of regaining directional control.')
    ]
  };
  // DRAFT END loss-of-braking-mem
  // DRAFT BEGIN reactive-windshear-mem
  DRILLS['reactive-windshear-mem'] = {
    title: 'REACTIVE WINDSHEAR [MEM]', level: 1, sd: null, phase: 'Approach · 800 ft',
    brief: 'DRAFT (not checked against the FCOM): on a stabilised approach the aircraft meets sudden wind changes. The red WINDSHEAR message shows on both PFDs and the aural WINDSHEAR, WINDSHEAR, WINDSHEAR sounds. This is a memory item: the pilot flying acts at once, with no checklist in hand.',
    learn: [
      'The reactive system looks at the aircraft\'s own energy: it warns when it senses a real loss of airspeed or flight path caused by windshear, in take-off and in approach. It does not look ahead; that is the predictive system.',
      'The reaction is the same on a manual flight and with the autopilot engaged: full thrust at once, and fly the pitch the flight director (SRS) asks for.',
      'Do not change the configuration while in the windshear. Flaps, slats and gear stay as they are until the aircraft is out of it and flying safely.',
      'The speed trend and the wind readout on the PFD and ND show how the energy is changing. The protections (alpha floor, and the stall warning) stay available if the speed falls.'
    ],
    steps: [
      N('WINDSHEAR (red on both PFDs) + aural WINDSHEAR x3', 'r'),
      A('THRUST LEVERS', 'TOGA', [THR1, THR2], { move: true, hint: 'Pedestal, thrust levers: push both to the TO GA detent (the stop at the top of the gate).',
        why: 'Full go-around thrust, called by the PF. With the levers in TOGA the SRS mode engages and the flight director gives the pitch order.' }),
      Q('What is the first action of the memory item on a WINDSHEAR warning in the approach?', 'Thrust levers to TOGA', ['Select flaps up', 'Disconnect the autothrust and reduce thrust', 'Retract the landing gear'],
        'Thrust comes first because the energy is being lost. The configuration is not changed while the aircraft is in the shear.'),
      N('AP/FD ....... KEEP ENGAGED (if engaged)', 'c'),
      N('SRS ORDERS .... FOLLOW', 'c'),
      Q('If the pilot is hand-flying, what pitch guidance does he follow?', 'The SRS orders on the flight director', ['The speed bug set on the FCU', 'Level flight on the horizon', 'The glide slope needle only'],
        'The SRS gives the pitch that keeps the best climb speed. If the flight director is not available, the crew pitches up to a fixed attitude from the procedure, using the speed trend as a guide.'),
      N('CONF ....... DO NOT CHANGE', 'c'),
      Q('When the windshear warning is active, what should be done with flaps and gear?', 'Leave them as they are until clear of the windshear', ['Retract the flaps to reduce drag', 'Retract the gear for a better climb', 'Extend the flaps to full to gain lift'],
        'Moving the configuration during the shear adds drag changes and workload at the worst time. The crew reconfigures once the aircraft is climbing and clear.'),
      N('SPD TREND / WIND ... MONITOR', 'c'),
      Q('The speed falls towards the stall in the shear and the pilot pulls the stick fully back. What protects the aircraft?', 'The alpha protection: alpha floor gives TOGA thrust and the angle of attack is limited', ['Nothing: the pilot must avoid the stall alone', 'The speed brakes extend by themselves', 'The flaps retract automatically'],
        'In normal law the angle of attack is limited, and alpha floor commands TOGA thrust. The pilot can use the full stick travel if he has to, without exceeding the limit.')
    ]
  };
  // DRAFT END reactive-windshear-mem
  // DRAFT BEGIN tcas-mem
  var TCAS_AP1 = ['FCU', 'AP1', 1];
  DRILLS['tcas-mem'] = {
    title: 'TCAS WARNING [MEM]', level: 1, sd: null, phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): a memory-item lesson. In cruise a traffic advisory is followed by a resolution advisory (RA). You fly the standard TCAS warning procedure by hand, without the AP/FD TCAS mode.',
    learn: ['A traffic advisory (TA, "TRAFFIC TRAFFIC") only warns you: look for the traffic and be ready, but make no manoeuvre on a TA alone.',
      'An RA gives a vertical instruction on the PFD: a red zone to keep out of and a green zone to fly into on the vertical speed scale.',
      'If the aircraft has the AP/FD TCAS mode and TCAS shows on the FMA, the autopilot can fly the RA. Without it, the pilot flying takes over by hand.',
      'Only a small, smooth correction is needed. Never fly into the red, and never move against the RA because of what ATC says: the RA comes first.',
      'The memory items are done at once, from memory. Tell ATC only after the conflict is over, or when the workload allows.'],
    steps: [
      N('TA: "TRAFFIC TRAFFIC"', 'a'),
      Q('You get a TA only, with no RA. What do you do?', 'Look for the traffic and be ready, but keep the flight path', ['Climb at once to get away from it', 'Disconnect the autopilot and descend', 'Switch TCAS to STBY'],
        'A TA only prepares you. A manoeuvre is flown only when an RA comes, and then only in the direction the RA gives.'),
      N('RA: "CLIMB CLIMB"', 'r'),
      T('PF: take the aircraft by hand. Disconnect the autopilot (AP1 off).', { ctl: TCAS_AP1, sel: false },
        'The autopilot is disconnected first so the pilot flying can follow the RA directly with the sidestick. The flight directors are then switched off too, so no bar commands against the RA; the autothrust stays engaged.'),
      N('FD 1+2.........OFF', 'c'),
      N('FLY GREEN V/S ZONE, AVOID RED', 'c'),
      Q('On the PFD, how do you fly the RA?', 'Smoothly put the vertical speed into the green zone and stay out of the red', ['Level off at the selected altitude and ignore the scale', 'Fly the vertical speed needle to the red zone edge', 'Follow the flight director bars'],
        'The green zone on the V/S scale is the vertical speed that gives separation. The red zone is the one to avoid, and a small smooth change is enough.'),
      Q('ATC gives an instruction that is the opposite of the RA. Which do you follow?', 'The RA', ['ATC, because they have the radar picture', 'The one that needs the smaller change', 'Whichever the Captain prefers'],
        'The RA is coordinated between the two aircraft. Following ATC against it could put both aircraft in the same level.'),
      N('CLEAR OF CONFLICT', 'g'),
      Q('When may you return to the cleared flight path after the RA?', 'When "CLEAR OF CONFLICT" is announced', ['As soon as you see the traffic', 'As soon as the RA is over by half', 'Once ATC has been called'],
        'The aural message tells you the conflict is over. Then fly back to the clearance and tell ATC what happened.')
    ]
  };
  // DRAFT END tcas-mem
  // DRAFT BEGIN gpws-mem
  DRILLS['gpws-mem'] = {
    title: 'GPWS [MEM]', level: 1, sd: null, phase: 'Approach · night, hilly terrain',
    brief: 'DRAFT (not checked against the FCOM): Descending at night over high ground, the GPWS calls "PULL UP" or "TERRAIN, TERRAIN". This is a memory-item procedure: the crew reacts at once, without reading anything.',
    learn: ['A PULL UP or TERRAIN warning (red) must be obeyed at once, in any weather and by day or night, unless the crew can see clearly that there is no danger.',
      'Cautions such as SINK RATE, DON\'T SINK or TOO LOW TERRAIN (amber) call for a prompt correction of the flight path or configuration, not the full escape.',
      'The pilot flying does the actions; the pilot monitoring watches the speed and the flight path and calls out what he sees.',
      'The recovery continues until the warning has stopped and the aircraft is safely clear of the terrain.'],
    steps: [
      T('Disconnect the autopilot (FCU: press AP1).', { ctl: ['FCU', 'AP1', 1], sel: false },
        'The autopilot is taken off so the pilot can pull up at once, with full back stick if needed. Autothrust stays on: it will command full thrust when the levers go to TOGA.'),
      Q('The warning sounds "PULL UP". What is the pitch action?', 'Pull the stick back at once, to the stop if needed, and aim for the initial pitch of the escape', ['Reduce the descent rate gently, then reassess', 'Level the wings first and wait for the warning to stop', 'Call ATC for clearance, then pull up'],
        'Time matters more than smoothness. The high-AOA protection lets the pilot pull fully without stalling the aircraft.'),
      A('THR LEVERS', 'TOGA', [THR1, THR2], { move: true, hint: 'Pedestal, thrust levers: push both forward to TOGA.',
        why: 'Maximum thrust gives the best climb gradient. A/THR stays active and commands it.' }),
      N('SPEED BRAKES..CHECK RETRACTED'),
      Q('Why must the speed brakes be retracted in the escape?', 'They spoil lift and add drag, which costs climb performance', ['They disconnect the autothrust', 'They set off a second warning', 'They lock the thrust levers at TOGA'],
        'If the lever is not at RET, move it there. Every bit of lift and thrust is needed to clear the terrain.'),
      Q('When should the wings be kept level during a PULL UP escape?', 'When there is no certainty about the terrain to the sides: turning costs climb', ['Never: always turn away from the high ground', 'Only in cloud', 'Only with the autopilot on'],
        'The turn is made only if the crew is sure of the terrain and a turn is clearly safer. Otherwise bank is kept to a minimum.'),
      N('CONTINUE UNTIL THE WARNING STOPS'),
      Q('When does the crew stop the escape manoeuvre?', 'When the warning has stopped and the aircraft is clear of the terrain, with a safe altitude reached', ['As soon as the first "PULL UP" has sounded', 'After 30 seconds', 'When the autopilot is re-engaged'],
        'Then the PF tells the PM, the aircraft is climbed to a safe altitude, ATC is told, and the cause is reviewed.'),
      Q('What does an amber "SINK RATE" call require?', 'A prompt check and correction of the flight path or descent rate', ['The full TOGA escape at once', 'Nothing: it is only advisory', 'Switching the GPWS off'],
        'A caution is not a warning. Correct the excessive rate or the configuration; if the warning escalates to PULL UP, do the escape.')
    ]
  };
  // DRAFT END gpws-mem
  // DRAFT BEGIN stall-warning-at-liftoff-mem
  var STALL_WARNING_AT_LIFTOFF_MEM_THR1 = ['THR', 'Thrust lever 1', 1], STALL_WARNING_AT_LIFTOFF_MEM_THR2 = ['THR', 'Thrust lever 2', 1];
  DRILLS['stall-warning-at-liftoff-mem'] = {
    title: 'STALL WARNING AT LIFTOFF [MEM]', level: 1, sd: null, phase: 'Take-off · rotation',
    brief: 'DRAFT (not checked against the FCOM): A memory-item drill. At rotation the stall warning sounds as the aircraft leaves the runway. There is no ECAM procedure: the crew acts from memory, and the first job is to make sure the aircraft really flies away.',
    learn: [
      'On the ground and just after liftoff the warning can be false (wrong angle-of-attack data, for example a blocked or damaged vane), but it can also be real (contaminated wing, wrong configuration or speeds). Without time to tell which, treat it as real.',
      'The first answer is the same as for any stall near the ground: maximum thrust and a controlled pitch attitude, with the wings level. Losing height to gain speed is not an option close to the ground.',
      'Once the aircraft is climbing safely, the crew sorts out the cause. If the warning was false, the next problem is unreliable speed information.'
    ],
    steps: [
      A('THR LEVERS', 'TOGA', [STALL_WARNING_AT_LIFTOFF_MEM_THR1, STALL_WARNING_AT_LIFTOFF_MEM_THR2], { move: true,
        hint: 'Pedestal, thrust levers: move them to TO GA.', why: 'Memory item: full take-off thrust at once, to give the aircraft the energy to keep climbing.' }),
      Q('Why is the stall recovery at liftoff different from a stall at altitude?', 'There is no height to trade: thrust is set to maximum and the nose is kept at a controlled attitude',
        ['The nose is pushed well down to gain speed, as at altitude', 'Thrust is reduced to idle to avoid a pitch-up', 'The flaps are retracted at once to cut drag'],
        'Close to the ground, pushing the nose down to regain speed would fly the aircraft into the runway or obstacles. Maximum thrust and a set attitude keep it flying.'),
      Q('In the memory item, what pitch attitude is flown after liftoff with a stall warning?', 'About 15 degrees nose up, adjusted to keep a safe flight path', ['About 5 degrees nose down', 'About 25 degrees nose up', 'Whatever keeps the speed trend at zero'],
        'A fixed, moderate attitude is the same idea as for unreliable speed: use a pitch and thrust known to give a safe climb while the cause is not known.'),
      Q('What else must the crew keep while the warning sounds?', 'Wings level, and the take-off configuration unchanged', ['A bank of 30 degrees away from obstacles', 'Flaps and slats retracted immediately', 'Speed brakes extended'],
        'Rolling the wings level keeps the lift vertical, and leaving flaps and slats alone avoids adding a change while the aircraft is already marginal.'),
      Q('The climb is safe and the warning continues, but the speeds on the PFD look reasonable. What is the likely next step?', 'Suspect a false warning and treat the situation as unreliable airspeed', ['Shut down the engine that is vibrating', 'Reject the take-off', 'Retract the landing gear and level off at once'],
        'A warning that does not match the flight situation points to a bad angle-of-attack source. The crew continues, flies pitch and thrust, and applies the unreliable speed procedure.')
    ]
  };
  // DRAFT END stall-warning-at-liftoff-mem
  // DRAFT BEGIN stall-recovery-mem
  DRILLS['stall-recovery-mem'] = {
    title: 'STALL RECOVERY [MEM]', level: 1, sd: null, phase: 'Cruise · FL390',
    brief: 'DRAFT (not checked against the FCOM): A memory-item procedure, not an ECAM alert. The stall warning sounds and the speed is falling away: recover from the approach to the stall using the memory items, in order.',
    learn: ['The stall warning (the cricket and the synthetic voice STALL) is a recall item: the crew acts at once, from memory, without waiting for the ECAM.',
      'The first aim is to cut the angle of attack: a nose-down input comes before anything else. Thrust and speed brakes follow.',
      'Pitch alone is not enough close to the ground or at high altitude, where there is little thrust margin; that is why the sequence is the same but the nose-down input is the key.',
      'Do not wait for the autopilot: when it disconnects at the stall warning, the pilot flying flies the recovery by hand.'],
    steps: [
      T('Open the thrust lever panel on the pedestal.', { panel: 'THR' },
        'STALL STALL, autopilot off. The thrust levers are on the pedestal. The recovery is flown by hand: nose down first, then bank, then thrust.'),
      Q('What is the very first action of the stall recovery?', 'Apply nose-down pitch to reduce the angle of attack',
        ['Select TOGA thrust', 'Retract the speed brakes', 'Call MAYDAY to ATC'],
        'The wing stalls because the angle of attack is too high, so the first step is to lower it with the sidestick. Thrust helps, but it cannot cure a stalled wing alone.'),
      Q('What do you do with the bank?', 'Level the wings, once the nose is coming down',
        ['Increase the bank to lose height faster', 'Keep the bank to stay on the heading', 'Bank must not be touched at all'],
        'A banked wing at a high angle of attack can drop and add roll. Wings level makes the recovery simple and keeps the lift vertical.'),
      A('THRUST', 'TOGA', [THR1, THR2], { move: true, hint: 'Pedestal, thrust levers: move both out of the CL detent up to TO GA.', why: 'Thrust helps the speed to build up. At high altitude the pitch input matters most; at low level full thrust is fine.' }),
      Q('What do you check on the speed brake lever?', 'It is retracted', ['It is at 1/2', 'It is at FULL', 'It is armed'],
        'Extended speed brakes spoil the lift and add drag, so they are checked retracted. The aircraft must not be slowed down any more.'),
      Q('When can the recovery be ended?', 'When the stall warning has stopped and there is no more buffet',
        ['As soon as the nose is below the horizon', 'As soon as the thrust levers are at TOGA', 'When the autopilot can be re-engaged'],
        'The warning and the buffet show the wing is flying again. Then the flight path is recovered smoothly, thrust is reduced and the speed is brought back to normal.')
    ]
  };
  // DRAFT END stall-recovery-mem
  // DRAFT BEGIN unreliable-speed-mem
  // Source: FCOM PRO-ABN-NAV (Nov 2021) [MEM] UNRELIABLE SPEED INDICATION (memory items, flight path stabilised, affected ADR identification); the pitch/thrust tables are not drilled
  var UNRELIABLE_SPEED_MEM_FCU_AP = ['FCU', 'AP1', 1], UNRELIABLE_SPEED_MEM_FD = ['EFISL', 'FD', 1], UNRELIABLE_SPEED_MEM_HEAT = ['ANTIICE', 'PROBE/\nWINDOW HEAT', 1];
  var UNRELIABLE_SPEED_MEM_ADR1 = ['ADIRS', 'ADR1', 1], UNRELIABLE_SPEED_MEM_ADR2 = ['ADIRS', 'ADR2', 1], UNRELIABLE_SPEED_MEM_ADR3 = ['ADIRS', 'ADR3', 1];
  DRILLS['unreliable-speed-mem'] = {
    title: 'UNRELIABLE SPEED [MEM]', level: 1, sd: null, phase: 'Climb · FL120',
    brief: 'Climbing through FL120 in cloud, the speeds on the PFDs and the standby indicator no longer agree, and the speed does not match the pitch and thrust. If the safe conduct of the flight is affected, the unreliable speed procedure starts with the memory items.',
    learn: ['Blocked or iced probes can give wrong speeds that agree with each other, so a speed that looks normal is not proof. Compare pitch, thrust and climb rate with what you expect.',
      'The memory items come first: autopilot, flight directors and autothrust off, then a known pitch and thrust for the phase of flight. Below the thrust reduction altitude it is 15 degrees and TOGA; above it and below FL100, 10 degrees and CLB; above FL100, 5 degrees and CLB.',
      'Only when the flight path is stable do you look for the faulty ADR: probe heat on, cross-check every speed source, then switch off the ADR that is wrong.',
      'If you cannot tell which ADR is wrong, or all of them are, keep one ADR on and switch the other two off, so the flight control laws cannot accept two sources that agree and are both wrong.'],
    setup: function (s) { s.alt = 12000; s.phaseLabel = 'CLB'; },
    steps: [
      N('IF SAFE CONDUCT OF FLIGHT IMPACTED:', 'w'),
      A('AP', 'OFF', UNRELIABLE_SPEED_MEM_FCU_AP, { sel: false, hint: 'FCU: press AP1 to disconnect the autopilot.', why: 'The autopilot would follow the wrong speed.' }),
      N('A/THR......................OFF', 'c'),
      A('FD', 'OFF', UNRELIABLE_SPEED_MEM_FD, { sel: false, hint: 'Glareshield, Captain EFIS panel: FD off (repeat on the F/O side in the aircraft).', why: 'The flight director bars are computed from the same bad data.' }),
      Q('Why are the autopilot, flight directors and autothrust switched off first?', 'They are driven by speed data that may be wrong', ['They are lost with the first ADR failure anyway', 'They stop the thrust levers moving', 'They would disconnect the ADRs later'],
        'The automatics keep following whatever speed they receive. The crew flies by hand on a known pitch and thrust instead.'),
      N('PITCH/THRUST:', 'w'),
      N('ABV FL100.............5° / CLB', 'c'),
      A('THR LEVERS', 'MOVE', [THR1, THR2], { move: true, hint: 'Pedestal, thrust levers: A/THR is off; set the thrust for the phase of flight (here CLB, above FL100).', why: 'Thrust is set by hand to the value for the phase of flight.' }),
      Q('Climbing above FL100 with the memory items, which pitch and thrust do you fly?', '5 degrees nose up and CLB thrust', ['15 degrees nose up and TOGA', '10 degrees nose up and idle', '2 degrees nose down and MCT'],
        'Above FL100 the table gives 5 degrees and CLB. Below the thrust reduction altitude it is 15 degrees and TOGA, and between that altitude and FL100 it is 10 degrees and CLB.'),
      N('FLAPS...MAINTAIN CURRENT CONF', 'c'),
      N('SPEEDBRAKES......CHECK RETRACTED', 'c'),
      N('L/G..........................UP', 'c'),
      N('WHEN FLIGHT PATH STABILIZED:', 'w'),
      N('FLIGHT PATH......KEEP STABILIZED', 'c'),
      N('RESPECT STALL WARNING', 'w'),
      N('AFFECTED ADR IDENTIFICATION', 'w'),
      A('PROBE/WINDOW HEAT', 'ON', UNRELIABLE_SPEED_MEM_HEAT, { hint: 'Overhead ANTI ICE panel, right side: PROBE/WINDOW HEAT ON.', why: 'Ice on a probe is the usual cause, so heat is forced on first.' }),
      N('ALL SPEED INDICATIONS..X CHECK', 'c'),
      Q('Why is the standby speed not a fully independent check against ADR 3?', 'ADR 3 and the standby indicator use the data of the same probe', ['The standby indicator is driven by the GPS', 'ADR 3 is always the faulty one', 'The standby indicator is only correct on the ground'],
        'If both read the same blocked probe, they will agree and still be wrong. Compare all three ADR sources, the standby and the pitch and thrust.'),
      N('IF AT LEAST ONE ADR CONFIRMED RELIABLE:', 'w'),
      N('RELIABLE AIR DATA........USE', 'c'),
      A('UNRELIABLE ADR pb(s)', 'OFF', UNRELIABLE_SPEED_MEM_ADR1, { hint: 'Overhead ADIRS panel: switch off the unreliable ADR (here ADR 1).', why: 'The faulty ADR no longer sends its data to the displays and the flight controls.' }),
      N('IF AFFECTED ADR(S) CANNOT BE IDENTIFIED, OR ALL ADRs AFFECTED:', 'w'),
      N('KEEP ONE ADR ON', 'c'),
      Q('If you cannot tell which ADR is wrong, why do you switch two of the three ADRs off?', 'So the flight control laws cannot use two sources that agree but are both unreliable', ['To save electrical power', 'To make the standby instruments the master', 'To reset the ADIRUs for the approach'],
        'Two blocked probes can give the same wrong value, and the computers would trust them. With one ADR left there is nothing to agree with.'),
      N('FOR LANDING: USE FLAP 3', 'w'),
      N('APP SPD..................VLS +10 KT', 'c'),
      N('LDG DIST PROC..............APPLY', 'c')
    ]
  };
  // DRAFT END unreliable-speed-mem
  // DRAFT BEGIN emer-descent-mem
  DRILLS['emer-descent-mem'] = {
    title: 'EMER DESCENT [MEM]', level: 1, sd: null, phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): The cabin altitude warning sounds in cruise and the cabin is depressurising fast. Work the memory items of the emergency descent: oxygen, communication, descent, speed brakes and thrust.',
    learn: ['An emergency descent is flown from memory by the pilot flying, with the pilot monitoring on oxygen too. The ECAM actions are read afterwards.',
      'The aim is to reach a level where people can breathe without oxygen (FL 100, or the minimum safe altitude if that is higher) before the oxygen runs out or hypoxia sets in.',
      'Typical order: crew oxygen masks on, communication established between the pilots, then the descent itself. Mind the surrounding traffic and terrain.'],
    steps: [
      T('Open the FCU to select the descent level.', { panel: 'FCU' },
        'Set the ALT knob to FL 100 (or the minimum safe altitude if higher), then pull it: the aircraft descends in open descent.'),
      Q('What is the first memory item of an emergency descent?', 'Crew oxygen masks on, with communication established', ['Speed brakes full', 'Transponder to 7700', 'Passenger masks on'],
        'Protecting the crew comes first: without oxygen the pilots could lose useful consciousness before the descent is under way.'),
      T('Put the speed brake lever to FULL.', { ctl: SPD_BRK, pos: 'FULL' },
        'Full speed brakes raise the rate of descent. Extend them smoothly and keep the speed well above the lowest selectable speed.'),
      T('Bring the thrust levers to IDLE.', { ctl: THR1, pos: 'IDLE' },
        'Idle thrust with full speed brakes gives the fastest descent. Open descent also commands idle thrust.'),
      Q('Where does the descent stop?', 'At FL 100 or the minimum safe altitude if higher', ['At FL 250', 'At 3 000 ft above the airport', 'At the cabin altitude warning level'],
        'Around FL 100 the air is breathable without oxygen. Over high ground the safe altitude is the limit.'),
      Q('What do the crew do after the memory items are complete?', 'Turn off the airway if needed, tell ATC, set 7700 if appropriate, announce to the cabin, then read the ECAM actions', ['Continue at the same heading and wait for ATC', 'Reset the packs at once', 'Land at the nearest runway without calling anyone'],
        'The memory items protect the crew and start the descent; the communication and the ECAM actions follow once the aircraft is under control.')
    ]
  };
  // DRAFT END emer-descent-mem
  // DRAFT BEGIN lg-abnormal-landing
  var LG_ABNORMAL_LANDING_LEVER = ['LGLEVER', 'Landing gear lever', 1], LG_ABNORMAL_LANDING_CRANK = ['GRAVITY', 'GRAVITY GEAR EXTN', 1];
  var LG_ABNORMAL_LANDING_FLAPS = ['FLAPS', 'FLAPS', 1];
  DRILLS['lg-abnormal-landing'] = {
    title: 'LANDING WITH ABNORMAL L/G', sysWord: 'L/G', level: 2, sd: 'WHEEL', phase: 'Approach · 2 500 ft',
    brief: 'DRAFT (not checked against the FCOM): On approach the gear does not come down normally and stays unlocked after the gravity extension is tried. You fly the abnormal landing: configure, brief, land on the runway centreline and shut the engines down once stopped.',
    learn: ['Tell ATC and the cabin crew early. The Captain briefs the passengers on the brace position and the exits.', 'Burning fuel before landing lowers the landing speed and the energy in a gear collapse; use it if time and fuel allow.', 'After touchdown the thrust levers go to idle and the nose is held off as long as the elevator allows (nose gear problem).', 'With the aircraft stopped, shut down the engines and pull the fire pushbuttons so no fuel feeds a fire, then decide on an evacuation.'],
    setup: function (s) { s.hyd.G.p = 0; },
    memo: [{ t: 'LAND ASAP', c: 'a' }],
    steps: [
      MASTER,
      A('L/G LEVER', 'DOWN', LG_ABNORMAL_LANDING_LEVER, { pos: 'DOWN', why: 'The lever stays at DOWN so the normal extension is selected.', hint: 'Main panel: landing gear lever.' }),
      A('GRVTY GEAR EXTN', 'ON', LG_ABNORMAL_LANDING_CRANK, { pos: ['1 TURN', '2 TURNS', '3 TURNS'], why: 'Pull the crank out and turn it clockwise 3 turns. The handcrank isolates the gear from green and lets it fall and lock by gravity.', hint: 'Pedestal: gravity gear extension crank.' }),
      Q('What does the gravity extension crank do?', 'It releases the gear and doors from hydraulic control so they fall and lock down by gravity', ['It pumps the gear down with the yellow system', 'It resets the LGCIUs', 'It powers the gear with the blue electric pump'],
        'Turning the crank mechanically unlocks the uplocks and door locks and cuts green off the gear; the gear falls by its own weight and the air load helps it lock.'),
      A('FLAPS', 'LDG CONF', LG_ABNORMAL_LANDING_FLAPS, { pos: ['2', '3', 'FULL'], why: 'Select the landing flaps, FULL if possible. Full flaps give the lowest approach speed, so the least energy at touchdown.', hint: 'Pedestal: flaps lever.' }),
      N('GPWS L/G GEAR NOT DOWN may sound.', 'a'),
      Q('Why is the approach flown with the flaps at FULL?', 'It gives the lowest landing speed, so the least energy if the gear collapses', ['It stops the gear warning', 'It keeps the autobrake available', 'It reduces the fuel burn'],
        'A slower touchdown means a shorter ground run and less damage and energy in any gear collapse.'),
      N('.AFTER STOPPING :', 'w'),
      N('ENG MASTER 1+2......OFF', 'c'),
      N('ENG 1+2 FIRE P/B......PUSH', 'c'),
      Q('Why are the engine fire pushbuttons pushed once the aircraft has stopped?', 'To cut off fuel, hydraulic fluid and bleed air at the source of any fire', ['To discharge the fire bottles automatically', 'To switch the APU off', 'To release the gear doors'],
        'Pushing the fire pushbutton closes the fuel, hydraulic and bleed valves of that engine; the agents are discharged separately only if a fire is shown.')
    ],
    sts: { left: [['-L/G.........GRVTY EXTN', 'c'], ['LDG DIST PROC......APPLY', 'c'], ['', 'c'], ['SLATS/FLAPS SLOW', 'g']], inop: ['L/G RETRACT', 'NORM BRK', 'AUTO BRK'] },
    statusQ: Q('With the gear extended by gravity, can it be retracted again?', 'No, it stays down for the rest of the flight', ['Yes, with the lever to UP', 'Yes, after the crank is stowed', 'Yes, by the yellow system'],
      'The gravity extension is one-way: L/G RETRACT is listed under INOP SYS and the gear stays down.')
  };
  // DRAFT END lg-abnormal-landing
  // DRAFT BEGIN fuel-gravity-feeding
  var FUEL_GRAVITY_FEEDING_L1 = ['FUEL', '1', 1], FUEL_GRAVITY_FEEDING_L2 = ['FUEL', '2', 1], FUEL_GRAVITY_FEEDING_R1 = ['FUEL', '1', 2], FUEL_GRAVITY_FEEDING_R2 = ['FUEL', '2', 2];
  DRILLS['fuel-gravity-feeding'] = {
    title: 'FUEL L+R WING TK PUMP LO PR', name: 'GRAVITY FUEL FEEDING', sysWord: 'FUEL', level: 2, sd: 'FUEL', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): In cruise all four wing tank pumps lose delivery pressure. The engines can still be fed by gravity, but only at a limited altitude, so the aircraft must descend.',
    learn: ['Each wing tank has two pumps. With all of them lost, fuel reaches the engines only by gravity from the wing tanks.',
      'Gravity feeding works only at lower altitudes, and not under negative G or large sideslip, so thrust changes and manoeuvres are kept gentle.',
      'The centre tank cannot be used: its fuel needs the wing tank pumps and the transfer valves to move it.'],
    setup: function (s) { s.fuel.li = 3200; s.fuel.ri = 3200; },
    lights: [FUEL_GRAVITY_FEEDING_L1, FUEL_GRAVITY_FEEDING_L2, FUEL_GRAVITY_FEEDING_R1, FUEL_GRAVITY_FEEDING_R2],
    memo: [{ t: 'LAND ASAP', c: 'a' }],
    steps: [
      MASTER,
      N('MAX FL........100/200', 'c'),
      A('L TK PUMP 1', 'OFF', FUEL_GRAVITY_FEEDING_L1, { clears: true, hint: 'Overhead FUEL panel: left wing tank pump 1 OFF.', why: 'The failed pump is switched off and its FAULT light goes out.' }),
      A('L TK PUMP 2', 'OFF', FUEL_GRAVITY_FEEDING_L2, { clears: true, hint: 'Overhead FUEL panel: left wing tank pump 2 OFF.', why: 'Both left pumps are off.' }),
      A('R TK PUMP 1', 'OFF', FUEL_GRAVITY_FEEDING_R1, { clears: true, hint: 'Overhead FUEL panel: right wing tank pump 1 OFF.', why: 'The failed pump is switched off and its FAULT light goes out.' }),
      A('R TK PUMP 2', 'OFF', FUEL_GRAVITY_FEEDING_R2, { clears: true, hint: 'Overhead FUEL panel: right wing tank pump 2 OFF.', why: 'All four wing pumps are off.' }),
      Q('Why is the descent needed after the pumps are lost?', 'Gravity feed works only below a limited altitude', ['The centre tank must be used first', 'The pumps recover at lower altitude', 'The fuel freezes at high altitude'],
        'Without pumps the fuel runs to the engines by gravity, and at high altitude the low pressure can let the engines starve.'),
      N('AVOID NEGATIVE G FACTOR', 'c'),
      Q('Why avoid negative G?', 'Fuel can lift away from the tank outlets', ['The pumps are damaged by it', 'The crossfeed valve would close', 'It trips the fuel pump FAULT lights'],
        'Gravity feed needs the fuel to sit over the outlets; negative G lifts it off and the engines can flame out.')
    ],
    sts: { left: [['MAX FL.............100/200', 'c'], ['AVOID NEGATIVE G FACTOR', 'c'], ['FUEL GRVTY FEED', 'c'], ['CTR TK FUEL UNUSABLE', 'c']], inop: ['L+R TK PUMPS', 'CTR TK XFR'] },
    statusQ: Q('What does the STATUS page tell you about the centre tank fuel?', 'It cannot be used', ['It feeds the engines by gravity', 'It is dumped overboard', 'It feeds only engine 1'],
      'Centre tank fuel must be moved by the wing pumps and transfer valves, so it is out of reach.')
  };
  // DRAFT END fuel-gravity-feeding
  // DRAFT BEGIN lg-gravity-extension
  DRILLS['lg-gravity-extension'] = {
    title: 'L/G GRAVITY EXTENSION', sysWord: 'L/G', level: 2, sd: 'WHEEL', phase: 'Approach · 3000 ft',
    brief: 'DRAFT (not checked against the FCOM): On approach the gear lever is selected DOWN but the gear stays up: there is no green pressure to extend it. Extend the gear with the gravity extension handle.',
    learn: [
      'Normal extension and retraction use the green system. Without green pressure the gear cannot move by itself.',
      'The gravity handle isolates the gear from green, unlocks the doors and legs, and lets the gear fall and lock down.',
      'The handle is pulled out and turned clockwise three turns. Once the gear is down, leave the lever DOWN and do not try to retract it.'
    ],
    setup: function (s) { s.hyd.G.p = 0; },
    memo: [{ t: 'LDG DIST PROC', c: 'c' }],
    steps: [
      MASTER,
      N('NORMAL EXTENSION NOT POSSIBLE', 'a'),
      A('L/G LEVER', 'DOWN', ['LGLEVER', 'Landing gear lever', 1], { pos: 'DOWN', hint: 'Main panel, gear lever: select DOWN and check the gear indications.', why: 'The normal extension is tried first; with no green pressure the gear does not move.' }),
      A('GRVTY GEAR EXTN', 'PULL OUT', ['GRAVITY', 'GRAVITY GEAR EXTN', 1], { pos: 'PULLED OUT', hint: 'Pedestal, gravity gear extension handle: pull it out.', why: 'Pulling the handle isolates the gear from the green system.' }),
      A('GRVTY EXTN TURN CW', '2 TURNS', ['GRAVITY', 'GRAVITY GEAR EXTN', 1], { pos: '2 TURNS', hint: 'Pedestal, gravity gear extension handle: turn it clockwise, two turns so far.', why: 'The handle is turned clockwise, one turn at a time.' }),
      A('GRVTY EXTN TURN CW', '3 TURNS', ['GRAVITY', 'GRAVITY GEAR EXTN', 1], { pos: '3 TURNS', hint: 'Pedestal, gravity gear extension handle: the third turn.', why: 'After the third turn the doors and legs are released and the gear falls down and locks.' }),
      Q('What does the gravity extension handle do to the gear?', 'Isolates it from green and releases the uplocks so it falls down and locks', ['Pressurises it from the blue system', 'Extends it with the yellow hand pump', 'Drives it down with an electric motor'],
        'No hydraulic power is used: the handle mechanically frees the doors and legs, and gravity with the airstream locks them down.'),
      N('LDG DIST PROC......APPLY', 'c'),
      Q('After a gravity extension, what do you do with the gear lever?', 'Leave it DOWN and do not retract the gear', ['Cycle it UP and DOWN to check the locks', 'Select UP once the gear is locked', 'Move it to the OFF position'],
        'The gear stays down for the rest of the flight. Retraction is not possible and the green system is isolated.'),
      Q('What do you check to confirm the gear is down and locked?', 'Three green triangles on the LDG GEAR indicator', ['The L/G CTL light is lit', 'Two green triangles are enough', 'The nose gear door light is out'],
        'Each leg shows a green triangle when it is down and locked. A red UNLK means that leg is not locked.')
    ],
    sts: { left: [['L/G.......DO NOT RETRACT', 'c'], ['LDG DIST PROC......APPLY', 'c']], inop: ['L/G RETRACT'] },
    statusQ: Q('Why does STATUS show L/G RETRACT as inoperative?', 'The gear is isolated from the green system after a gravity extension', ['The LGCIUs are both off', 'The gear doors are missing', 'The lever is locked by the weight on wheels'],
      'Once the handle is used, the gear cannot be retracted until it is reset on the ground.')
  };
  // DRAFT END lg-gravity-extension
  // DRAFT BEGIN nav-ra-faults
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV RA 1 AND 2 FAULT (DUAL RA FAILURE); crew awareness, no E/WD actions; STATUS from the FCOM (optional-equipment lines left out); screenshots still to come
  DRILLS['nav-ra-faults'] = {
    title: 'NAV RA 1 AND 2 FAULT', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Descent · FL100',
    brief: 'In the descent, both radio altimeters stop working. The crew must plan an approach without radio height: no autoland, no automatic height callouts, and direct law once the gear is down.',
    learn: ['Each radio altimeter measures the real height above the ground, up to 2500 ft. Its value goes to the PFD, the autopilot, the GPWS and the flight controls.',
      'With both lost, the automatic callouts and the GPWS functions that need radio height are lost, and so is the windshear detection that depends on it.',
      'The autopilot flare and touchdown are timed from radio height, so autoland and CAT 2 are lost. The approach is flown with barometric height.'],
    memo: [],
    steps: [
      MASTER,
      Q('Both radio altimeters have failed. Which automatic function is lost?', 'Autoland, because the flare needs radio height',
        ['The autopilot in all modes', 'The ILS signal', 'Barometric altitude on the PFD'],
        'The autopilot flare and touchdown are timed from radio height, so autoland is lost. CAT 2 is listed as inoperative too.')
    ],
    sts: { left: [['APPR PROC:', 'w'], [' -FOR LDG.....USE FLAPS 3', 'c'], [' -GPWS LDG FLAP 3.....ON', 'c'], ['APPR SPD : VREF + 10 KT', 'c'], ['LDG DIST PROC......APPLY', 'c'], ['WHEN L/G DN : DIRECT LAW', 'a']],
      inop: ['RA 1+2', 'A/CALL OUT', 'GPWS', 'CAT 2', 'REAC W/S DET', 'TCAS'] },
    statusQ: Q('What changes in the flight controls when the landing gear goes down?', 'They revert to direct law in pitch and roll',
      ['Nothing: normal law stays', 'Only the rudder changes', 'The autopilot takes over the flare'],
      'The STATUS line WHEN L/G DN : DIRECT LAW warns of it. Gear extension is the moment the law changes, so the crew expects a more direct feel for the landing.')
  };
  // DRAFT END nav-ra-faults
  // DRAFT BEGIN nav-ir-faults
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV IR 1(2)(3) FAULT (IR 1 case); the TCAS and optional-equipment INOP lines are left out
  var NAV_IR_FAULTS_IR1 = ['ADIRS', 'IR1', 1], NAV_IR_FAULTS_ATT = ['SWITCHING', 'ATT HDG', 1], NAV_IR_FAULTS_ATC = ['ATC', 'ATC SYS', 1];
  DRILLS['nav-ir-faults'] = {
    title: 'NAV IR 1 FAULT', sysWord: 'NAV', level: 2, sd: null, phase: 'Cruise · FL350',
    brief: 'Cruising. Inertial reference 1 fails: the Captain\'s attitude and heading flags appear and the IR 1 FAULT light comes on. IR 2 and IR 3 are healthy.',
    learn: ['Each ADIRU has an air data part (ADR) and an inertial part (IR). An IR fault loses only attitude, heading and inertial position and speed for that side.',
      'IR 3 is the spare: the ATT HDG switching selector moves the Captain\'s or First Officer\'s displays onto it.',
      'The transponder is switched to the system on the healthy side, so that it does not keep using data from the failed side.',
      'If the alignment was only lost, the IR can sometimes be recovered in ATT mode (see IR ALIGNMENT IN ATT MODE).'],
    memo: [],
    lights: [NAV_IR_FAULTS_IR1],
    steps: [
      MASTER,
      A('ATT HDG SWTG', 'CAPT 3', [NAV_IR_FAULTS_ATT], { pos: 'CAPT 3', hint: 'Pedestal switching panel: ATT HDG selector to CAPT 3.', why: 'The Captain\'s PFD and ND now take attitude and heading from IR 3.' }),
      Q('After ATT HDG is set to CAPT 3, which source drives the Captain\'s attitude?', 'IR 3', ['IR 2', 'IR 1 in ATT mode', 'The standby horizon only'],
        'CAPT 3 replaces the Captain\'s IR 1 by IR 3. The F/O stays on IR 2.'),
      A('ATC/XPDR', 'SYS 2', [NAV_IR_FAULTS_ATC], { pos: '2', hint: 'Pedestal ATC / TCAS panel: ATC SYS selector to 2.', why: 'Transponder 2 takes its data from the F/O side, which is still healthy.' }),
      Q('Why is the transponder moved to system 2?', 'Transponder 1 is fed from the failed IR 1 side', ['Transponder 2 has a stronger signal', 'IR 3 only feeds transponder 2', 'To reset transponder 1'],
        'The ECAM asks for the transponder on the side that still has good data. Transponder 1 depends on the Captain\'s side, which has just lost its IR.')
    ],
    sts: { left: [['IR MAY BE AVAIL IN ATT', 'g'], ['CAT 3 SINGLE ONLY', 'g']], inop: ['IR 1', 'CAT 3 DUAL', 'GPWS TERR'] },
    statusQ: Q('What does "IR MAY BE AVAIL IN ATT" on STATUS tell the crew?', 'The IR may still give attitude and heading in ATT mode, with the heading entered by hand', ['The IR is back to full navigation by itself', 'IR 3 is aligned and in use', 'The ADR of the same unit is lost too'],
      'If the IR lost only its alignment, selecting ATT mode and entering the heading can bring attitude and heading back, but not the full navigation data.')
  };
  // DRAFT END nav-ir-faults
  // DRAFT BEGIN nav-adr-faults
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV ADR 1(2)(3) FAULT (ADR 1 case); STATUS INOP lines from the FCOM text, screenshots still to come
  var NAV_ADR_FAULTS_ADR1 = ['ADIRS', 'ADR1', 1], NAV_ADR_FAULTS_SW = ['SWITCHING', 'AIR DATA', 1];
  DRILLS['nav-adr-faults'] = {
    title: 'NAV ADR 1 FAULT', sysWord: 'NAV', level: 2, sd: null, phase: 'Cruise · FL350',
    brief: 'In cruise, air data reference 1 fails. The Captain\'s airspeed and altitude can no longer be trusted, and NAV ADR 1 FAULT appears.',
    learn: [
      'Each ADIRU has an air data reference (ADR) part and an inertial reference (IR) part. The ADR gives airspeed, altitude, mach, angle of attack and temperature.',
      'ADR 1 feeds the Captain\'s side, ADR 2 the F/O\'s side, and ADR 3 is the spare. The AIR DATA switch on the switching panel moves one side to ADR 3.',
      'The failed ADR is then switched off at its pushbutton so it cannot feed bad data. The IR part of the same unit is not affected by the ADR pushbutton.',
      'If two ADRs disagree and none is clearly at fault, the procedure is not this one: use the unreliable speed procedure.'
    ],
    setup: function () {},
    lights: [NAV_ADR_FAULTS_ADR1],
    memo: [],
    steps: [
      MASTER,
      A('AIR DATA SWTG', 'CAPT 3', NAV_ADR_FAULTS_SW, { pos: 'CAPT 3', hint: 'Switching panel: AIR DATA to CAPT 3.', why: 'The Captain\'s side now takes its air data from ADR 3.' }),
      Q('After AIR DATA is set to CAPT 3, which unit feeds the Captain\'s air data?', 'ADR 3', ['ADR 2', 'ADR 1, which stays on as back-up', 'The standby instruments only'],
        'ADR 3 replaces the failed unit on the Captain\'s side. The F/O keeps ADR 2, so the two sides use different sources.'),
      A('ADR 1 P/B', 'OFF', NAV_ADR_FAULTS_ADR1, { clears: true, hint: 'Overhead ADIRS panel: ADR 1 pushbutton OFF.', why: 'The failed unit stops sending its data to the displays and the other systems.' }),
      Q('Why is the faulty ADR switched off and not left on?', 'To stop it sending wrong air data to the displays and other systems', ['To save electrical power', 'To reset it for later use', 'To switch the Captain\'s PFD to the F/O'],
        'A failed ADR can give plausible but wrong speed and altitude. Switching it off disconnects its output.')
    ],
    sts: { left: [['CAT 3 SINGLE ONLY', 'g']], inop: ['ADR 1', 'CAT 3 DUAL', 'GPWS'] },
    statusQ: Q('With ADR 1 off and ADR 3 on the Captain\'s side, which landing capability is lost on STATUS?', 'CAT 3 DUAL: only CAT 3 SINGLE is left', ['CAT 1', 'All ILS approaches', 'Nothing: ADR 3 is a full replacement'],
      'A dual-fail-operational approach needs both sides on their own units. The STATUS lists CAT 3 DUAL as inoperative and leaves CAT 3 SINGLE.')
  };
  // DRAFT END nav-adr-faults
  // FCOM PRO-ABN-NAV, OVERSPEED and RECORDER (Nov 2021): drills added from the owner's FCOM text. STATUS/INOP lines come from the FCOM
  // text only (optional-equipment lines left out) and are still to be checked against the owner's screenshots.
  var FN_ADR1 = ['ADIRS', 'ADR1', 1], FN_ADR2 = ['ADIRS', 'ADR2', 1], FN_ADR3 = ['ADIRS', 'ADR3', 1], FN_IR1 = ['ADIRS', 'IR1', 1], FN_IR2 = ['ADIRS', 'IR2', 1];
  var FN_AIR = ['SWITCHING', 'AIR DATA', 1], FN_ATT = ['SWITCHING', 'ATT HDG', 1], FN_ATC = ['ATC', 'ATC SYS', 1];
  // The F/CTL ALTN LAW alert and the STATUS page that follow the dual ADR and IR drills.
  function FN_ALTN(q) {
    return { lines: [N('F/CTL ALTN LAW', 'a', { word: 'F/CTL', boxed: true }), N('     (PROT LOST)', 'a'), N('MAX SPEED........320 KT')], memo: [], sd: 'F/CTL',
      text: 'F/CTL ALTN LAW: the associated alert follows. Pitch is in alternate law without protections.', note: 'The next alert is F/CTL ALTN LAW.', q: q };
  }
  function FN_STS(left, inop, q) { return { lines: [], memo: [], sd: 'STS', sts: { left: left, inop: inop }, text: 'STATUS: review the limits, the approach procedure and the inoperative systems.', q: q }; }
  var FN_LAW_APPR = [['APPR PROC:', 'w'], [' -FOR LDG.....USE FLAP 3', 'c'], [' -GPWS LDG FLAP 3.....ON', 'c'], ['APPR SPD : VREF + 10 KT', 'c'], ['LDG DIST PROC......APPLY', 'c'], ['ALTN LAW : PROT LOST', 'a'], ['WHEN L/G DN : DIRECT LAW', 'a']];
  var FN_LAW_Q = Q('Why does the STATUS ask for FLAP 3 and not CONF FULL for landing?', 'CONF FULL would degrade the handling in this reduced law', ['FLAP 3 gives a shorter landing distance', 'FULL flaps are not available with ADR or IR faults', 'FLAP 3 re-arms the protections'],
    'The flight controls are in alternate law without protections and go to direct law with the gear down. The FCOM says not to select CONF FULL, so as not to degrade the handling qualities.');

  // Source: FCOM PRO-ABN-NAV (Nov 2021) [QRH] ADR 1+2+3 FAULT
  DRILLS['nav-adr-123-fault'] = {
    title: 'NAV ADR 1+2 FAULT', name: 'ADR 1+2+3 FAULT', sysWord: 'NAV', level: 2, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: all three air data references fail. The ECAM shows only the dual ADR alerts. Airspeed and altitude on the main displays are lost, so the crew switches the ADRs off and flies with the standby instruments.',
    learn: ['With all three ADRs lost, ECAM raises every dual alert (1+2, 1+3 and 2+3), but the single procedure is the QRH one for all three.',
      'The air data switching and the transponder actions on the ECAM no longer help, so the crew disregards them.',
      'Flight controls go to alternate law and then direct law at gear extension. The cabin pressure controllers also lose data, so the cabin is run in manual mode.',
      'The landing gear safety valve is closed: the gear must be lowered by gravity.'],
    memo: [],
    lights: [FN_ADR1, FN_ADR2, FN_ADR3],
    steps: [
      MASTER,
      A('ALL ADR pbs', 'OFF', [FN_ADR1, FN_ADR2, FN_ADR3], { clears: true, hint: 'Overhead ADIRS panel: switch ADR 1, ADR 2 and ADR 3 off.', why: 'None of the three ADRs can be trusted, so they are all disconnected.' }),
      N('STBY INST.................USE', 'c'),
      N('DISREGARD ECAM ACTIONS FOR AIR DATA SWTG AND ATC', 'w'),
      Q('Why are the ECAM actions for air data switching and ATC disregarded?', 'With all ADRs lost, they have no effect', ['They would switch the ADRs back on', 'They are only for the ground', 'They are done later by the autopilot'],
        'Air data switching moves a side to ADR 3, and the transponder needs air data for the altitude. With no ADR, neither action helps.'),
      A('CABIN PRESS MODE SEL', 'MAN', PRESS_MODE, { hint: 'Overhead CABIN PRESS panel: MODE SEL to MAN.', why: 'Without air data the cabin pressure controllers cannot work, so the crew controls the outflow valve.' }),
      N('MAN V/S CTL...........AS RQRD', 'c'),
      Q('What is the target cabin vertical speed in manual mode?', 'About 500 ft/min in the climb and 300 ft/min in the descent', ['1500 ft/min both ways', '300 ft/min in the climb and 500 ft/min in the descent', 'Zero, with the outflow valve closed'],
        'A gentle target keeps the cabin comfortable. The crew also follows a cabin altitude target for the cruise level.')
    ],
    seq: [FN_ALTN(),
      FN_STS([['MAX SPEED......320/.82', 'c'], ['MANEUVER WITH CARE', 'c'], ['RUD WITH CARE ABV 160 KT', 'c']].concat(FN_LAW_APPR),
        ['F/CTL PROT', 'WINDSHEAR DET', 'GPWS', 'ADR 1+2+3', 'AP 1+2', 'A/THR', 'RUD TRV LIM 1+2', 'CAB PR 1+2', 'YAW DAMPER', 'ATC/XPDR 1', 'ATC/XPDR 2'],
        Q('Why must the landing gear be lowered by gravity with all ADRs lost?', 'The landing gear safety valve is closed', ['The gear lever is disconnected', 'The green hydraulic system is lost', 'The gear doors are jammed'],
          'The gear safety valve is controlled closed when the air data is lost, so retraction does not work and the gravity extension is the way down.'))]
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) [QRH] IR ALIGNMENT IN ATT MODE (ADIRS panel part; the MCDU entry is shown as notes)
  DRILLS['nav-ir-alignment-att'] = {
    title: 'IR ALIGNMENT IN ATT MODE', level: 1, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: an IR has lost its alignment, with a red ATT flag on the PFD and a red HDG flag on the ND. Attitude and heading can be recovered in ATT mode by entering the heading.',
    learn: ['In ATT mode the IR gives attitude and heading only, not position or ground speed. The heading is entered by hand and must be checked against the standby compass.',
      'The ALIGN light comes on for 30 seconds: during that time the aircraft is held at constant speed, heading and flight level.'],
    steps: [
      T('Set the IR 1 mode selector to ATT (overhead ADIRS panel).', { ctl: ['ADIRS', 'IR 1 MODE', 1], pos: 'ATT' }, 'IR (affected) MODE SEL: ATT. The ALIGN light stays on for 30 s and the MCDU shows ATT MODE.'),
      N('KEEP SPEED, HEADING AND FL CONSTANT FOR 30 s', 'w'),
      Q('Why must speed, heading and flight level be kept constant for 30 seconds?', 'The IR uses that time to find the vertical, so manoeuvring would spoil the alignment', ['The autopilot needs it to re-engage', 'The ADR is reset during that time', 'The MCDU is loading the flight plan'],
        'The inertial unit needs a steady aircraft to settle on attitude. Manoeuvres in that time give a wrong attitude.'),
      N('FMS DATA PAGE: IRS MONITOR, SET HDG', 'w'),
      N('CROSSCHECK HDG WITH STBY COMPASS', 'w'),
      Q('The heading is entered by hand in ATT mode. How should it be monitored?', 'Cross-check it regularly with the standby compass and update it as required', ['It needs no check once entered', 'Compare it with the radio altimeter', 'Only check it before the descent'],
        'An ATT mode heading is not updated by the system with position data, so it drifts and needs regular checking.')
    ]
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV ADR 1+2(1+3)(2+3) FAULT (ADR 1+2 case); INOP footnotes for N.W. STEER, GPWS and RUD TRV LIM are not clear in the text and are left out
  DRILLS['nav-adr-12-fault'] = {
    title: 'NAV ADR 1+2 FAULT', sysWord: 'NAV', level: 2, sd: null, phase: 'Cruise · FL350',
    brief: 'In cruise, ADR 1 and ADR 2 both fail. Normal law is lost, and only ADR 3 is left to give the Captain air data.',
    learn: ['With two ADRs lost, the flight control normal laws are lost. Pitch alternate law keeps static stability, and all protections except manoeuvre protections are lost.',
      'ADR 3 is set to the Captain\'s side and the two failed ADRs are switched off.',
      'The predictive GPWS functions are inhibited by the loss of data, so the GPWS TERR and SYS lights may come on; the crew then switches both off.',
      'Check the speed is below 215 kt before selecting flaps 1: the flap computers set CONF 1+F instead of CONF 1.'],
    memo: [],
    lights: [FN_ADR1, FN_ADR2],
    steps: [
      MASTER,
      A('AIR DATA SWTG', 'CAPT 3', FN_AIR, { pos: 'CAPT 3', hint: 'Switching panel: AIR DATA to CAPT 3.', why: 'ADR 3 now supplies the Captain\'s side.' }),
      A('ADR (AFFECTED) P/B', 'OFF', [FN_ADR1, FN_ADR2], { clears: true, hint: 'Overhead ADIRS panel: ADR 1 and ADR 2 OFF.', why: 'Both failed units are disconnected.' }),
      Q('What does the loss of two ADRs do to the flight control laws?', 'Normal law is lost: pitch alternate law with all protections lost except manoeuvre protection', ['Direct law at once', 'Normal law stays with a reduced speed range', 'Only the rudder is affected'],
        'The computers lose the data they need for the protections. The aircraft is flown carefully, with the speed limited to 320 kt.')
    ],
    seq: [FN_ALTN(Q('Why is the maximum speed 320 kt?', 'The high-speed protection is lost', ['The flaps are jammed', 'The engines are limited', 'The gear safety valve is closed'],
      'With no high-speed protection, the crew keeps well below VMO to stay away from an overspeed the aircraft would not prevent.')),
      FN_STS([['MAX SPEED......320 KT', 'c']].concat(FN_LAW_APPR), ['F/CTL PROT', 'ADR 1+2', 'AP 1+2', 'A/THR', 'ATC/XPDR 1', 'ATC/XPDR 2', 'CAT 2'], FN_LAW_Q)]
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV ADR DISAGREE
  DRILLS['nav-adr-disagree'] = {
    title: 'NAV ADR DISAGREE', sysWord: 'NAV', level: 2, sd: null, phase: 'Cruise · FL350',
    brief: 'In cruise, the two remaining ADRs give different speed or angle of attack after one was rejected. The alternate law is latched and the protections are lost.',
    learn: ['The alert comes when one ADR is rejected or faulty and the other two disagree on speed or angle of attack.',
      'The crew compares the speeds on both PFDs and the standby indicator. If the speeds disagree, they use the ADR check procedure, which is the unreliable speed procedure.',
      'If the speeds agree, the disagreement is in the angle of attack, and the STATUS warns of a risk of undue stall warning.'],
    memo: [],
    steps: [
      MASTER,
      N('AIR SPD..................X CHECK', 'c'),
      Q('What do you compare first?', 'The speed on both PFDs and on the standby airspeed indicator', ['The fuel flow of both engines', 'The radio altitude of both RAs', 'The GPS ground speed only'],
        'Three independent indications are compared, so that the faulty source shows up as the odd one out.'),
      N('.IF SPD DISAGREE :', 'w'),
      N('-ADR CHECK PROC.........APPLY', 'c'),
      N('.IF NO SPD DISAGREE :', 'w'),
      N('-AOA DISCREPANCY', 'w'),
      Q('The speeds agree, but the alert stays. What can follow?', 'A risk of undue stall warning, because the angle of attack disagrees', ['A loss of all engine thrust', 'An automatic reversion to direct law', 'A loss of the radio altimeters'],
        'If the speed is good, the disagreement is in the angle of attack, which the stall warning uses.')
    ],
    seq: [FN_ALTN(),
      FN_STS([['MAX SPEED......320 KT', 'c']].concat(FN_LAW_APPR, [['RISK OF UNDUE STALL WARN', 'g']]), ['F/CTL PROT'], FN_LAW_Q)]
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV ALTI DISCREPANCY; no STATUS in the FCOM
  DRILLS['nav-alti-discrepancy'] = {
    title: 'NAV ALTI DISCREPANCY', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: the altitudes on the Captain\'s and the F/O\'s PFDs differ by more than 500 ft in STD, or 250 ft with QNH or QFE set.',
    learn: ['The standby altimeter is the third reference: it shows which side is wrong.', 'The AIR DATA switch then puts ADR 3 onto the faulty side.'],
    memo: [],
    steps: [
      MASTER,
      N('ALT......................X CHECK', 'c'),
      N('AIR DATA SWTG.........AS RQRD', 'c'),
      Q('How do you find which altimeter is wrong?', 'Cross-check both PFDs with the standby altimeter', ['Look at the ND range', 'Wait for the autopilot to disconnect', 'Reset the FCU'],
        'The two PFD values disagree, so the standby altimeter decides which one is faulty. ADR 3 is then selected on that side.')
    ]
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV CAPT(F/O)(STBY) AOA FAULT
  DRILLS['nav-aoa-fault'] = {
    title: 'NAV CAPT AOA FAULT', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: the Captain\'s angle of attack sensor fails. It is a crew awareness alert, with no action on the E/WD.',
    learn: ['There are three angle of attack sensors: Captain, F/O and standby.', 'A failed sensor is only listed as inoperative; the other sensors carry on.'],
    memo: [],
    steps: [
      MASTER,
      Q('What does the crew do on the ECAM for this alert?', 'Nothing: it is for awareness, and the sensor appears on STATUS as inoperative', ['Switch ADR 1 off', 'Set AIR DATA to CAPT 3', 'Reset the ELACs'],
        'The FCOM gives no action. The STATUS page lists the Captain\'s angle of attack sensor as inoperative.')
    ],
    sts: { left: [], inop: ['CAPT AOA'] },
    statusQ: Q('Which item is listed as inoperative on STATUS?', 'The Captain\'s angle of attack sensor', ['ADR 1', 'The Captain\'s PFD', 'The stall warning'],
      'Only the failed sensor is listed. ADR 1 itself is not failed.')
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV ATC/XPDR 1(2) FAULT (XPDR 1 case)
  DRILLS['nav-atc-xpdr-1-fault'] = {
    title: 'NAV ATC/XPDR 1 FAULT', sysWord: 'NAV', level: 2, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: transponder 1 fails. The transponder selector must go to system 2.',
    learn: ['Two transponders share one control panel; the ATC SYS selector chooses between them.', 'In RVSM airspace, autopilot 1 goes with transponder 1 and autopilot 2 with transponder 2.'],
    memo: [],
    steps: [
      MASTER,
      A('ATC/XPDR', 'SYS 2', FN_ATC, { pos: '2', hint: 'Pedestal ATC / TCAS panel: ATC SYS selector to 2.', why: 'Transponder 2 takes over the replies.' }),
      Q('In RVSM airspace, which autopilot goes with transponder system 2?', 'Autopilot 2', ['Autopilot 1', 'Either, they are not linked', 'Neither: both are off'],
        'The FCOM says: select AP1 if SYS 1 is used and AP2 if SYS 2 is used.')
    ],
    sts: { left: [], inop: ['ATC/XPDR 1'] },
    statusQ: Q('What does STATUS show for this failure?', 'Only ATC/XPDR 1 as inoperative', ['TCAS and both transponders', 'ADR 1', 'CAT 3 DUAL'], 'Transponder 2 is working, so only transponder 1 is listed.')
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV ATC/XPDR 1+2 FAULT
  DRILLS['nav-atc-xpdr-12-fault'] = {
    title: 'NAV ATC/XPDR 1+2 FAULT', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: both transponders fail. It is an awareness alert with no action, and TCAS is lost too.',
    learn: ['TCAS needs the transponder to talk to other aircraft, so it is listed with the transponders.'],
    memo: [],
    steps: [
      MASTER,
      Q('Which other system is lost when both transponders fail?', 'TCAS', ['The weather radar', 'The radio altimeters', 'The GPWS basic modes'], 'The STATUS lists TCAS, ATC/XPDR 1 and ATC/XPDR 2 as inoperative.')
    ],
    sts: { left: [], inop: ['TCAS', 'ATC/XPDR 1', 'ATC/XPDR 2'] },
    statusQ: Q('The traffic collision system is on the INOP list. What should the crew expect?', 'No traffic or resolution advisories from TCAS', ['Only the resolution advisories are lost', 'The ND shows traffic as normal', 'TCAS moves to the standby transponder'],
      'Without transponders, TCAS is lost: the crew relies on ATC and on looking out.')
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV ATC/XPDR STBY; awareness only, no STATUS in the FCOM
  DRILLS['nav-atc-xpdr-stby'] = {
    title: 'NAV ATC/XPDR STBY', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: the transponder is on STBY in flight. The alert is for awareness.',
    learn: ['The alert comes on only when the crew sets the transponder to STBY in flight.'],
    memo: [],
    steps: [
      MASTER,
      Q('What triggers this alert?', 'The crew selects the transponder to STBY in flight', ['A transponder failure', 'A TCAS fault', 'A loss of ADR data'], 'It is a reminder, not a failure. Setting the transponder back to AUTO or ON clears the reason.')
    ]
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV ATT DISCREPANCY; no STATUS in the FCOM
  DRILLS['nav-att-discrepancy'] = {
    title: 'NAV ATT DISCREPANCY', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: the roll or pitch angles on the two PFDs differ by more than 5 degrees.',
    learn: ['The standby horizon is the independent check; IR 3 can then be put on the faulty side with the ATT HDG selector.'],
    memo: [],
    steps: [
      MASTER,
      N('ATT......................X CHECK', 'c'),
      N('ATT HDG SWTG..........AS RQRD', 'c'),
      Q('How do you find which PFD shows the wrong attitude?', 'Cross-check both with the standby horizon', ['Look at the ND heading', 'Compare the radio altimeters', 'Switch the ADIRS off'], 'The standby horizon is independent of the two main IRs, so it shows the odd one out. IR 3 is then selected on that side.')
    ]
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV BARO REF DISCREPANCY; no STATUS in the FCOM
  DRILLS['nav-baro-ref-discrepancy'] = {
    title: 'NAV BARO REF DISCREPANCY', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Climb · FL100',
    brief: 'FCOM: the baro reference is not the same on the Captain\'s and the F/O\'s sides.',
    learn: ['A mistake in the baro setting after a QNH change is the usual cause.'],
    memo: [],
    steps: [
      MASTER,
      N('BARO REF.................X CHECK', 'c'),
      Q('What do you check?', 'The baro reference on the Captain\'s side against the F/O\'s side', ['The ADR 3 pushbutton', 'The altitude alert on the FCU', 'The ELAC reset'], 'The two EFIS baro selections must be the same: STD, QNH or QFE on both sides.')
    ]
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV FM/GPS POS DISAGREE (the E/WD shows only A/C POS CHECK; the rest is the FCOM text for the crew)
  DRILLS['nav-fm-gps-pos-disagree'] = {
    title: 'NAV FM/GPS POS DISAGREE', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: the FM position and the GPS position disagree. The E/WD shows only A/C POS CHECK; the crew works out what to do from the MCDU.',
    learn: ['On the PROG page the crew compares the estimated accuracy with the required accuracy.', 'On an ILS or LOC approach the NAV mode is not used, and an RNAV approach is flown in the normal way only if visual references are sufficient.'],
    memo: [],
    steps: [
      MASTER,
      N('A/C POS...................CHECK', 'c'),
      Q('The estimated accuracy on the PROG page is above the required accuracy. What does the crew do?', 'Select HDG/TRK mode and use raw data', ['Keep NAV mode and use the FD', 'Switch the ADRs off', 'Press the GPWS TERR pushbutton'], 'When the navigation accuracy is not good enough, the crew flies with selected modes and raw data from the navaids.'),
      Q('During an ILS approach with this alert, what is done?', 'Do not use NAV mode and continue the approach', ['Go around at once', 'Switch to FLS mode', 'Use NAV mode only'], 'The ILS gives its own guidance, so the crew continues with the ILS and keeps NAV mode out of use.')
    ]
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV GPS 1(2) FAULT (GPS 1 case)
  DRILLS['nav-gps-fault'] = {
    title: 'NAV GPS 1 FAULT', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: GPS 1 fails. It is for crew awareness.',
    learn: ['GPS 2 keeps giving position to the flight management system.'],
    memo: [],
    steps: [
      MASTER,
      Q('What action does the E/WD ask for?', 'None: crew awareness, and GPS 1 is listed on STATUS', ['Switch ADR 1 off', 'Select GPS 2 on the MCDU', 'Reset the FMGC'], 'The failed GPS is listed under INOP SYS; the other GPS continues.')
    ],
    sts: { left: [], inop: ['GPS 1'] },
    statusQ: Q('What does STATUS show for GPS 1 FAULT?', 'GPS 1 as inoperative', ['FMGC 1 as inoperative', 'CAT 3 DUAL', 'ADR 1'], 'Only the GPS receiver is listed.')
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV GPWS FAULT
  DRILLS['nav-gpws-fault'] = {
    title: 'NAV GPWS FAULT', sysWord: 'NAV', level: 2, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: the GPWS fails and the SYS FAULT light comes on. The GPWS is switched off.',
    learn: ['The ECAM line GPWS OFF stays on the E/WD even after the pushbutton is pressed OFF.'],
    memo: [],
    lights: [GPWS_SYS],
    steps: [
      MASTER,
      A('GPWS', 'OFF', GPWS_SYS, { clears: true, hint: 'Overhead GPWS panel: SYS OFF.', why: 'The failed GPWS is isolated so it cannot give false warnings.' }),
      Q('After the SYS pushbutton is OFF, does the GPWS OFF line leave the E/WD?', 'No: it stays displayed', ['Yes, at once', 'Only after CLR', 'Only on the ground'], 'The FCOM says the line remains even after the pushbutton is switched OFF.')
    ],
    sts: { left: [], inop: ['GPWS'] },
    statusQ: Q('What is on the INOP list?', 'The GPWS', ['The radio altimeters', 'TCAS', 'The transponders'], 'The whole GPWS is lost.')
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV GPWS TERR DET FAULT
  DRILLS['nav-gpws-terr-det-fault'] = {
    title: 'NAV GPWS TERR DET FAULT', sysWord: 'NAV', level: 2, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: the terrain detection functions of the GPWS are lost. The terrain pushbutton is switched off.',
    learn: ['The basic GPWS modes 1 to 5 still work if the SYS FAULT and OFF lights are not lit.'],
    memo: [],
    lights: [GPWS_TERR],
    steps: [
      MASTER,
      A('GPWS TERR', 'OFF', GPWS_TERR, { clears: true, hint: 'Overhead GPWS panel: TERR OFF.', why: 'The failed terrain functions are inhibited.' }),
      Q('Which GPWS functions remain after this failure?', 'The basic modes 1 to 5', ['None', 'Only the terrain display', 'Only the windshear alert'], 'The basic modes continue as long as the SYS lights are not lit.')
    ],
    sts: { left: [], inop: ['GPWS TERR'] },
    statusQ: Q('What is on the INOP list?', 'GPWS TERR', ['The whole GPWS', 'The radio altimeters', 'TCAS'], 'Only the terrain function is lost.')
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV HDG DISCREPANCY; no STATUS in the FCOM
  DRILLS['nav-hdg-discrepancy'] = {
    title: 'NAV HDG DISCREPANCY', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: the headings on the Captain\'s and the F/O\'s displays differ by more than 5 degrees.',
    learn: ['The three IR headings can be compared on the ADIRS panel, or against the standby compass.'],
    memo: [],
    steps: [
      MASTER,
      N('HDG......................X CHECK', 'c'),
      N('ATT HDG SWTG..........AS RQRD', 'c'),
      Q('How do you find the faulty heading?', 'Compare the three IR headings on the ADIRS panel, or with the standby compass', ['Compare the ADR speeds', 'Press the FD pushbutton', 'Check the radio altimeters'], 'Three sources vote; the odd one is faulty, and IR 3 is selected on that side.')
    ]
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV IAS DISCREPANCY
  DRILLS['nav-ias-discrepancy'] = {
    title: 'NAV IAS DISCREPANCY', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: the speeds on the Captain\'s and the F/O\'s PFDs are different.',
    learn: ['One ADR may be giving wrong speeds. If the cause cannot be found, the unreliable speed procedure applies.'],
    memo: [],
    steps: [
      MASTER,
      N('AIR SPD..................X CHECK', 'c'),
      N('AIR DATA SWTG.........AS RQRD', 'c'),
      Q('Which indication helps you decide which PFD is right?', 'The standby airspeed indicator', ['The ND range', 'The FCU speed window', 'The radio altimeter'], 'The standby indicator is the third source. ADR 3 is then selected on the faulty side. If the sources cannot be sorted, use the unreliable speed procedure.')
    ],
    sts: { left: [['CAT 3 SINGLE ONLY', 'g']], inop: ['CAT 3 DUAL'] },
    statusQ: Q('Which landing capability does STATUS take away?', 'CAT 3 DUAL', ['CAT 1', 'All ILS approaches', 'CAT 2'], 'Only CAT 3 DUAL is lost; CAT 3 SINGLE remains.')
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV ILS 1(2)(1+2) FAULT (ILS 1 case, in flight)
  DRILLS['nav-ils-fault'] = {
    title: 'NAV ILS 1 FAULT', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Approach · 3000 ft',
    brief: 'FCOM: ILS receiver 1 fails. It is for crew awareness.',
    learn: ['The failed receiver and the CAT 2 capability are listed as inoperative.'],
    memo: [],
    steps: [
      MASTER,
      Q('Which approach capability is lost with ILS 1?', 'CAT 2', ['CAT 1', 'All visual approaches', 'The RNAV approach'], 'CAT 2 needs both ILS receivers, so it is listed as inoperative.')
    ],
    sts: { left: [], inop: ['ILS 1', 'CAT 2'] },
    statusQ: Q('What is on the INOP list?', 'ILS 1 and CAT 2', ['ILS 1 and GPWS', 'ILS 1 only', 'ILS 1 and 2'], 'In flight the failed receiver and CAT 2 are listed.')
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV IR 1+2(1+3)(2+3) FAULT (IR 1+2 case); yaw damper and optional-equipment INOP lines left out
  DRILLS['nav-ir-12-fault'] = {
    title: 'NAV IR 1+2 FAULT', sysWord: 'NAV', level: 2, sd: null, phase: 'Cruise · FL350',
    brief: 'In cruise, IR 1 and IR 2 fail. The attitude on the F/O\'s PFD is lost; the Captain\'s side can be given IR 3.',
    learn: ['With two IRs lost, normal law is lost: pitch alternate law with static stability, and all protections except manoeuvre protection are lost.',
      'IR 3 is set to the Captain\'s side with the ATT HDG selector. An IR that lost only its alignment may still give attitude in ATT mode.'],
    memo: [],
    lights: [FN_IR1, FN_IR2],
    steps: [
      MASTER,
      A('ATT HDG SWTG', 'CAPT 3', FN_ATT, { pos: 'CAPT 3', hint: 'Pedestal switching panel: ATT HDG selector to CAPT 3.', why: 'The Captain\'s PFD and ND now use IR 3.' }),
      Q('After this action, which side still has no attitude on its PFD?', 'The F/O\'s side', ['The Captain\'s side', 'Both sides', 'Neither side'], 'IR 3 is on the Captain\'s side. The F/O\'s IR 2 has failed, so that side has no attitude.')
    ],
    seq: [FN_ALTN(),
      FN_STS([['MAX SPEED......320 KT', 'c']].concat(FN_LAW_APPR, [['IR MAY BE AVAIL IN ATT', 'g']]), ['F/CTL PROT', 'IR 1+2', 'AP 1+2', 'A/THR', 'GPWS TERR', 'TCAS', 'CAT 2'], FN_LAW_Q)]
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV IR DISAGREE
  DRILLS['nav-ir-disagree'] = {
    title: 'NAV IR DISAGREE', sysWord: 'NAV', level: 2, sd: null, phase: 'Cruise · FL350',
    brief: 'In cruise, one IR is failed and the two others give different data. Direct law is active and all protections are lost until the faulty IR is off and the ELACs are reset.',
    learn: ['The standby horizon decides which IR is wrong.', 'After the faulty IR is off, ELAC 2 and then ELAC 1 are reset, OFF then ON. Pitch alternate law with reduced protections comes back.',
      'When the ELAC 1 is reset on the ground, the pitch trim goes back to 0 degrees.'],
    memo: [],
    steps: [
      MASTER,
      N('ATT......................X CHECK', 'c'),
      Q('Which instrument tells you which IR is wrong?', 'The standby horizon', ['The ND heading', 'The ADR 3 speed', 'The radio altimeter'], 'It is independent of the three IRs.'),
      N('.IF DISAGREE CONFIRMED :', 'w'),
      A('FAULTY IR', 'OFF', FN_IR1, { hint: 'Overhead ADIRS panel: the IR 1 pushbutton OFF (the faulty IR in this drill).', why: 'The faulty IR stops sending wrong attitude data.' }),
      A('ELAC 2', 'OFF THEN ON', ELAC2, { reset: true, sel: false, hint: 'Overhead FLT CTL panel (F/O side): ELAC 2 OFF, then ON again.', why: 'Resetting the ELACs lets them drop the faulty IR.' }),
      A('ELAC 1', 'OFF THEN ON', ELAC1, { reset: true, sel: false, hint: 'Overhead FLT CTL panel (Captain side): ELAC 1 OFF, then ON again.', why: 'The second ELAC is reset in the same way.' }),
      Q('What does the crew get back after the faulty IR is off and the ELACs are reset?', 'Pitch alternate law with reduced protections', ['Normal law with all protections', 'Mechanical backup', 'Nothing: direct law stays'], 'The aircraft leaves direct law and returns to alternate law.')
    ],
    seq: [FN_ALTN(),
      FN_STS([['MAX SPEED......320 KT', 'c']].concat(FN_LAW_APPR), ['F/CTL PROT'], FN_LAW_Q)]
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV LS TUNING DISAGREE
  DRILLS['nav-ls-tuning-disagree'] = {
    title: 'NAV LS TUNING DISAGREE', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Approach · 4000 ft',
    brief: 'FCOM: the tuning of the two ILS receivers (MMR 1 and 2) is different.',
    learn: ['The autopilot and flight directors will not arm the approach mode, or will disarm it, until both receivers are tuned alike.'],
    memo: [],
    steps: [
      MASTER,
      Q('What does the AP/FD do with this alert?', 'It inhibits the APPR mode or disarms it', ['It disconnects the autopilot', 'It selects the missed approach', 'It switches ILS 1 off'], 'APPR cannot arm, or is disarmed or reverts to the basic modes, until the tuning agrees.')
    ],
    sts: { left: [], inop: ['CAT 2'] },
    statusQ: Q('What does STATUS list?', 'CAT 2', ['CAT 1', 'ILS 1', 'The autopilots'], 'Only CAT 2 is inoperative.')
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV PRED W/S DET FAULT
  DRILLS['nav-pred-ws-det-fault'] = {
    title: 'NAV PRED W/S DET FAULT', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: the predictive windshear function fails when it is switched on. The alert can be cancelled by switching the weather radar and the predictive windshear function OFF and ON.',
    learn: ['If the alert goes away, the function is back; if not, it is lost.'],
    memo: [],
    steps: [
      MASTER,
      Q('How can this alert be cancelled?', 'Switch the radar and the predictive windshear function OFF, then ON', ['Reset ELAC 1', 'Switch ADR 1 off', 'Set the transponder to STBY'], 'If it comes back, the function is lost.')
    ],
    sts: { left: [], inop: ['PRED W/S DET'] },
    statusQ: Q('What is on the INOP list?', 'PRED W/S DET', ['REAC W/S DET', 'The radar display', 'GPWS'], 'Only the predictive part is lost.')
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV RA 1(2) FAULT (RA 1 case)
  DRILLS['nav-ra-1-fault'] = {
    title: 'NAV RA 1 FAULT', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Descent · FL100',
    brief: 'FCOM: radio altimeter 1 fails. It is for crew awareness.',
    learn: ['One radio altimeter is enough for CAT 2, but not for CAT 3.'],
    memo: [],
    steps: [
      MASTER,
      Q('Which approach capability is left?', 'CAT 2 only', ['CAT 3 DUAL', 'CAT 3 SINGLE', 'None'], 'CAT 3 is listed inoperative.')
    ],
    sts: { left: [['CAT 2 ONLY', 'g']], inop: ['RA 1', 'CAT 3', 'GPWS'] },
    statusQ: Q('Why is CAT 3 listed as inoperative?', 'It needs both radio altimeters', ['It needs ILS 2', 'It needs ADR 3', 'It needs the transponder'], 'With one radio altimeter lost the redundancy is lost.')
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV RA DEGRADED
  DRILLS['nav-ra-degraded'] = {
    title: 'NAV RA DEGRADED', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Descent · FL100',
    brief: 'FCOM: the heights from RA 1 and RA 2 are significantly different. It is for crew awareness.',
    learn: ['Neither radio altimeter is listed as failed: they only disagree.'],
    memo: [],
    steps: [
      MASTER,
      Q('What triggers this alert?', 'RA 1 and RA 2 give heights that are significantly different', ['A single RA failure', 'A loss of GPS', 'A baro disagreement'], 'The sources disagree but none is declared failed.')
    ]
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV TCAS FAULT
  DRILLS['nav-tcas-fault'] = {
    title: 'NAV TCAS FAULT', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: the TCAS has an internal failure. It is for crew awareness.',
    learn: ['TCAS is the traffic collision avoidance system.'],
    memo: [],
    steps: [
      MASTER,
      Q('What does the crew do on the ECAM for this alert?', 'Nothing: TCAS is listed as inoperative on STATUS', ['Set the transponder to STBY', 'Switch ADR 1 off', 'Reset the FMGC'], 'It is crew awareness.')
    ],
    sts: { left: [], inop: ['TCAS'] },
    statusQ: Q('What is on the INOP list?', 'TCAS', ['The transponders', 'ATC ALT RPTG', 'The weather radar'], 'Only TCAS is lost.')
  };
  // Source: FCOM PRO-ABN-NAV (Nov 2021) NAV TCAS STBY; awareness only, no STATUS in the FCOM
  DRILLS['nav-tcas-stby'] = {
    title: 'NAV TCAS STBY', sysWord: 'NAV', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: TCAS is on STBY in flight. It is a reminder.',
    learn: ['The alert comes when the crew selects STBY on the TCAS mode switch in flight.'],
    memo: [],
    steps: [
      MASTER,
      Q('What triggers this alert?', 'The crew sets TCAS to STBY in flight', ['A TCAS failure', 'A transponder failure', 'An ADR fault'], 'It is a reminder, not a failure.')
    ]
  };
  // Source: FCOM PRO-ABN-OVERSPEED (Nov 2021) OVERSPEED
  DRILLS['overspeed'] = {
    title: 'OVERSPEED', sysWord: 'OVERSPEED', level: 2, clr: true, sd: null, phase: 'Descent · FL250',
    brief: 'FCOM: the speed goes more than 4 kt above VMO (or 0.006 above MMO), or above VLE or VFE in the configuration. The E/WD gives the limits.',
    learn: ['The alert triggers above VMO + 4 kt, VLE + 4 kt (gear not up and locked or doors not closed) or VFE + 4 kt (slats or flaps out).',
      'VMO/MMO is 350 kt / 0.82; VLE is 280 kt / 0.67 (235 kt / 0.60 if dispatched with the gear down).',
      'VFE depends on the flap setting: CONF 1 230 kt, CONF 1+F 215 kt, CONF 2 200 kt, CONF 3 185 kt, CONF FULL 177 kt.'],
    memo: [],
    steps: [
      MASTER,
      N('VMO/MMO...............350/.82', 'c'),
      N('VLE...................280/.67', 'c'),
      N('VFE.................SEE BELOW', 'c'),
      Q('What is VFE with CONF 3?', '185 kt', ['177 kt', '200 kt', '215 kt'], 'The limits by configuration are: CONF 1 230 kt, 1+F 215 kt, 2 200 kt, 3 185 kt and FULL 177 kt.'),
      Q('What is VLE?', '280 kt / 0.67', ['350 kt / 0.82', '235 kt / 0.60 in every case', '215 kt'], 'VLE is the limit with the gear extended. 235 kt / 0.60 applies only with a dispatch with the gear down.')
    ]
  };
  // Source: FCOM PRO-ABN-RECORDER (Nov 2021) RECORDER DFDR FAULT
  DRILLS['recorder-dfdr-fault'] = {
    title: 'RECORDER DFDR FAULT', sysWord: 'RECORDER', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: the digital flight data recorder fails. It is for crew awareness.',
    learn: ['The DFDR records flight parameters for investigation. Its loss does not affect the flight.'],
    memo: [],
    steps: [
      MASTER,
      Q('What does the crew do on the ECAM for this alert?', 'Nothing: it is for awareness, and the DFDR is listed on STATUS', ['Reset the recorder on the RCDR panel', 'Land at the nearest airport', 'Switch the ADIRS off'], 'The FCOM gives no action.')
    ],
    sts: { left: [], inop: ['DFDR'] },
    statusQ: Q('What is on the INOP list?', 'DFDR', ['CVR', 'The ADIRS', 'The transponders'], 'Only the flight data recorder is listed.')
  };
  // Source: FCOM PRO-ABN-RECORDER (Nov 2021) RECORDER SYS FAULT
  DRILLS['recorder-sys-fault'] = {
    title: 'RECORDER SYS FAULT', sysWord: 'RECORDER', level: 2, clr: true, sd: null, phase: 'Cruise · FL350',
    brief: 'FCOM: the flight data interface unit fails. It is for crew awareness.',
    learn: ['The FDIU feeds the data recorder.'],
    memo: [],
    steps: [
      MASTER,
      Q('What does the crew do on the ECAM for this alert?', 'Nothing: it is for awareness, and the recorder system is listed on STATUS', ['Reset the FDIU on the overhead', 'Switch ADR 1 off', 'Divert'], 'The FCOM gives no action.')
    ],
    sts: { left: [], inop: ['RECORDER SYS'] },
    statusQ: Q('What is on the INOP list?', 'RECORDER SYS', ['DFDR only', 'The transponders', 'The GPS'], 'The recorder system is listed.')
  };
  // DRAFT BEGIN lg-nws-fault
  DRILLS['lg-nws-fault'] = {
    title: 'WHEEL N/W STRG FAULT', name: 'NWS FAULT', sysWord: 'WHEEL', level: 2, sd: 'WHEEL', phase: 'Approach · 3000 ft',
    brief: 'DRAFT (not checked against the FCOM): On approach the nose wheel steering computer reports a fault. The ECAM asks for a reset of the A/SKID & N/W STRG switch; if that fails, steering stays lost for the landing roll and the taxi.',
    learn: [
      'Nose wheel steering is powered by the yellow system and commanded by the BSCU, from the tiller or the rudder pedals.',
      'The A/SKID & N/W STRG switch feeds the BSCU. Switching it OFF then ON resets the computer.',
      'Without steering, directional control on the runway uses the rudder first, then differential braking.'
    ],
    lights: [],
    memo: [],
    steps: [
      MASTER,
      A('A/SKID & N/W STRG', 'OFF THEN ON', ASKID, { reset: true, sel: false, hint: 'Main panel, below the landing gear: A/SKID & N/W STRG, OFF then ON again.', why: 'The BSCU is reset. In this drill the fault stays.' }),
      N('.IF UNSUCCESSFUL :', 'w'),
      N('MAN ON RWY: USE RUDDER AND DIFF BRAKING', 'c'),
      Q('Why is the A/SKID & N/W STRG switch used for the reset?', 'It supplies the BSCU, which commands steering and anti-skid', ['It isolates the yellow hydraulic system', 'It disconnects the tiller from the rudder pedals', 'It re-arms the autobrake'],
        'The BSCU controls both functions, so cycling the switch restarts it. If the fault returns, steering stays unavailable.'),
      Q('With no nose wheel steering, what controls the aircraft on the landing roll?', 'Rudder at first, then differential braking', ['The tiller only', 'Thrust reversers at idle only', 'Nose gear castoring alone'],
        'The rudder is effective at speed. As it fades, use differential braking and keep the aircraft on the centreline.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS',
        sts: { left: [['', 'c']], inop: ['N/W STRG'] },
        text: 'STATUS is shown. Review it with the other pilot.', note: 'STATUS is shown.',
        q: Q('After landing with steering lost, what is needed to leave the runway?', 'Stop on the runway and ask for a tow', ['Taxi using the tiller', 'Taxi using the rudder pedals alone', 'Taxi using one engine at idle only'],
          'Without steering the aircraft cannot be taxied safely, so stop and request a tow. Brakes alone are not a taxi method.') }
    ]
  };
  // DRAFT END lg-nws-fault
  // DRAFT BEGIN lg-lgciu-faults
  DRILLS['lg-lgciu-faults'] = {
    title: 'L/G LGCIU 1 FAULT', name: 'LGCIU FAULTS', sysWord: 'L/G', level: 2, sd: 'WHEEL', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): In cruise, landing gear control and interface unit 1 fails. LGCIU 2 keeps working, so the gear itself is still controlled and monitored.',
    learn: ['Two LGCIUs read the gear and door position sensors. LGCIU 1 and 2 each feed a different set of users and supply the left and right triangles on the WHEEL page.',
      'The gear lever and the hydraulic selection do not depend on the LGCIUs: the gear still moves normally with one unit lost.',
      'With one unit lost, a system that needs both (some position indications and warnings) may lose its redundancy; the other LGCIU takes over the rest.',
      'If both units fail, the gear position cannot be read by the systems: the gear is then lowered by gravity.'],
    lights: [],
    memo: [],
    steps: [
      MASTER,
      N('NO ACTION REQUIRED', 'w'),
      Q('What is the crew action for a single LGCIU failure?', 'No action: the other LGCIU covers the functions', ['Switch the failed LGCIU OFF at once', 'Lower the gear by gravity', 'Reset the LGCIU with the circuit breaker in flight'],
        'One unit is enough for the gear indications. The ECAM asks for no action; the fault is noted for the approach and for maintenance.'),
      Q('Which WHEEL page markings are fed by LGCIU 1?', 'The left triangle of each gear', ['The right triangle of each gear', 'The brake temperature readings', 'The tyre pressures'],
        'Each gear has two triangles: the left one from LGCIU 1 and the right one from LGCIU 2. With LGCIU 1 lost, the left triangles are replaced by amber indications.')
    ],
    sts: { left: [['LDG DIST PROC......APPLY', 'c'], ['', 'c'], ['L/G POSITION INDICATION', 'g'], ['SINGLE SOURCE', 'g']], inop: ['LGCIU 1'] },
    statusQ: Q('Why is a second LGCIU failure a concern for the approach?', 'The gear position could no longer be read by the systems, so the gear would be lowered by gravity', ['The gear lever would no longer move', 'The brakes would be lost', 'The autopilot would disconnect'],
      'Both LGCIUs lost means no position sensing for the aircraft systems. The gear extension then uses the gravity procedure, and the gear is checked visually and with the downlock lights.')
  };
  // DRAFT END lg-lgciu-faults
  // DRAFT BEGIN lg-deflated-tire
  DRILLS['lg-deflated-tire'] = {
    title: 'TAXI WITH DEFLATED TIRE', level: 1, sd: null, phase: 'Taxi · on the ground',
    brief: 'DRAFT (not checked against the FCOM): a tyre is found or suspected to be deflated while the aircraft is on the ground, before or after a flight. This is a procedure, not an ECAM alert: no warning shows, so the decision and the care taken are the crew\'s.',
    learn: ['A tyre can be flat without any ECAM message. Crew reports, a ground engineer or the WHEEL page pressures are the clues.',
      'The aim is to stop damage getting worse: a deflated tyre can come off the rim, damage the wheel and hit nearby brakes, hydraulic lines and sensors.',
      'Move the aircraft as little and as gently as possible, slowly and with wide, smooth turns, and get engineering to look at it before it goes anywhere far.'],
    steps: [
      T('Press WHEEL on the ECAM control panel to look at the tyre pressures.', { sd: 'WHEEL' },
        'The WHEEL page shows the pressure of each tyre. A pressure well below its neighbours on the same gear points at the deflated tyre.'),
      Q('What is the first thing to do when a flat tyre is reported on the stand or the taxiway?', 'Stop, set the parking brake and ask for engineering assistance before moving on',
        ['Carry on to the runway at normal speed, since the tyre can be changed after landing', 'Apply full reverse thrust to slow the aircraft', 'Shut down both engines straight away and evacuate'],
        'Without an ECAM alert, nobody has judged the damage yet. Holding the aircraft where it is, and getting a proper look, is safer than rolling further on a damaged wheel.'),
      T('Set the parking brake ON while the situation is assessed.', { ctl: PARK_BRK, pos: 'ON' },
        'The parking brake holds the aircraft with the yellow hydraulic accumulator while the crew talk to engineering and ATC.'),
      Q('If the aircraft must be moved with a deflated tyre, how should it be taxied?', 'At low speed, with gentle braking and wide, smooth turns',
        ['At normal taxi speed to leave the runway quickly', 'With sharp turns using differential braking to keep the nose straight', 'With the A/SKID & N/W STRG switch OFF to save the nose wheel'],
        'Side load and heat from heavy braking or tight turns can push the flat tyre off the rim. Smooth, slow movement lowers that risk, and a tow is preferred when the damage is unknown.'),
      Q('Which of these is a good reason to avoid heavy braking with a deflated main tyre?', 'The remaining tyre on that gear takes more load, and the wheel and brake can be damaged',
        ['The normal brakes are lost whenever a tyre is flat', 'The autobrake cannot be disarmed on the ground', 'The yellow system would lose all its fluid'],
        'The other wheel on that gear carries part of the extra load, and a rim on the ground can heat and damage the brake. The brakes still work, so they are used with care, not avoided.'),
      Q('What must happen before the aircraft flies again?', 'Engineering inspects the wheels and the surrounding gear, and the tyre is changed',
        ['Nothing, if the tyre is topped up with air by the crew', 'The flight is allowed as long as the gear is not retracted', 'The crew may decide alone after a visual check from the cockpit'],
        'A deflated tyre can hide wheel, brake and hydraulic line damage, and the checks belong to maintenance. The result is written in the technical log.')
    ]
  };
  // DRAFT END lg-deflated-tire
  // DRAFT BEGIN fuel-temp
  DRILLS['fuel-temp'] = {
    title: 'FUEL L WING TK LO TEMP', sysWord: 'FUEL', name: 'FUEL TEMPERATURE', level: 2, sd: 'FUEL', phase: 'Cruise · FL390',
    brief: 'DRAFT (not checked against the FCOM): Long cold cruise at FL390. The left wing tank fuel temperature falls close to the freezing limit of the fuel, and the ECAM warns of it. No panel action is needed: the crew watches the temperature and acts to stop it falling.',
    learn: [
      'Fuel in the wing tanks cools slowly in a long cold-soaked cruise. If it gets too cold, wax crystals can form and restrict the flow to the engines.',
      'The caution comes from the wing tank temperature probe. Only the left or right wing tank can trigger it, so the crew checks which side on the FUEL page.',
      'There is no switch to warm the fuel. The crew reduces the cooling: a lower altitude (warmer air) or a higher Mach number (more ram air heating).'
    ],
    setup: function (s) { },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      T('Look at the FUEL page on the SD and read the temperatures under the tanks.', { sd: 'FUEL' }, 'The wing tank temperatures are shown in the lower part of the FUEL page, under each wing tank.'),
      N('-FUEL TEMP.......MONITOR', 'c'),
      Q('What is the main risk of a very cold fuel temperature?', 'Wax forming in the fuel and restricting the flow to the engines', ['The fuel boils and vapour enters the pumps', 'The wing tank pumps lose their electrical supply', 'The fuel quantity indication reads too high'],
        'Fuel gels or forms wax crystals when it is too cold. That can reduce the flow to the engines, so the temperature is watched.'),
      Q('Which action is used to stop the fuel cooling further?', 'Descend to a warmer altitude or increase speed', ['Switch the wing tank pumps OFF', 'Open the crossfeed valve', 'Switch the centre tank transfer to MAN'],
        'There is no fuel heater. Warmer air at a lower level, or more ram air heating at higher Mach, slows the cooling.'),
      Q('The fuel temperature stays low after you descend. What is the usual advice?', 'Continue to monitor it and consider landing at a suitable airport if it gets worse', ['Ignore it: the caution is only for the ground', 'Shut down the engine on that side', 'Dump the fuel from the cold tank'],
        'The crew keeps watching the temperature, and the decision to divert depends on the trend and the fuel limit.')
    ],
    seq: [
      { lines: [], memo: [], sd: 'STS', sts: { left: [['', 'c']], inop: [] },
        text: 'STATUS: nothing else to read for this caution.', note: 'ECAM shows STATUS.' }
    ]
  };
  // DRAFT END fuel-temp
  // DRAFT BEGIN fuel-overread
  DRILLS['fuel-overread'] = {
    title: 'FUEL OVERREAD', sysWord: 'FUEL', level: 2, sd: 'FUEL', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): In cruise the fuel quantity looks higher than the flight plan and the fuel used say it should be. A fuel quantity indication is suspected of reading too high, so the real fuel may be lower than shown.',
    learn: ['FOB on the SD comes from the quantity probes in the tanks. F.USED comes from the engine fuel flow meters, a separate source.',
      'Starting fuel minus F.USED gives a calculated fuel on board that does not depend on the tank probes.',
      'A quantity that reads too high is the dangerous direction: the crew believes it has more fuel than it has.'],
    setup: function (s) { s.fob = 9400; },
    memo: [{ t: 'FUEL CALCULATED USE', c: 'a' }],
    steps: [
      MASTER,
      N('FUEL FQI OVERREAD SUSPECTED', 'a'),
      T('Press FUEL on the ECAM control panel and read FOB and F.USED.', { sd: 'FUEL' },
        'Compare FOB with the fuel at departure minus F.USED, and with the flight plan figure for this point.'),
      Q('What do you do with the fuel figure when an overread is suspected?', 'Use the lower of the indicated and the calculated fuel', ['Trust the indicated FOB, it is the more modern source', 'Average the two figures', 'Use the flight plan figure only'],
        'When one source may be wrong in the unsafe direction, plan with the lower value.'),
      Q('Which source gives F.USED?', 'The engine fuel flow meters', ['The wing tank probes', 'The centre tank probe only', 'The FMGC database'],
        'Fuel flow is measured at the engines, so it is independent of the tank quantity probes.'),
      Q('Why is an overread worse than an underread?', 'The crew believes it has more fuel than it really has', ['The pumps stop feeding the engines', 'Fuel is lost from the tank', 'The fuel imbalance logic is disabled'],
        'Nothing physical changes; the danger is a planning error. Diversion and landing fuel are judged on a false figure.')
    ],
    sts: { left: [['FUEL QTY: USE CALCULATED FOB', 'c'], ['FUEL: CHECK F.USED REGULARLY', 'c'], ['', 'c'], ['DIVERSION: ASSESS FUEL', 'c']], inop: ['FQI'] },
    statusQ: Q('How is the remaining fuel found after this STATUS?', 'Departure fuel minus F.USED', ['Wing tank quantity doubled', 'Centre tank quantity plus 1000 kg', 'The last FMGC fuel prediction'],
      'F.USED does not rely on the suspect probes, so subtracting it from the departure fuel gives a safe figure.')
  };
  // DRAFT END fuel-overread
  // DRAFT BEGIN fuel-leak
  var FUEL_LEAK_ENG1 = ['ENGPED', 'ENG MASTER 1', 1];
  DRILLS['fuel-leak'] = {
    title: 'FUEL LEAK', sysWord: 'FUEL', level: 2, sd: 'FUEL', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): in cruise the crew notices the fuel on board falling faster than the fuel used, with the left wing tank running down. A leak from engine 1 is confirmed.',
    learn: [
      'A fuel leak is not always found by an ECAM alert: the clue is often the fuel on board (FOB) dropping faster than the fuel used (F.USED), or a growing imbalance.',
      'Crossfeed would only move fuel towards the leak, so the crossfeed valve stays closed.',
      'If the leak comes from an engine, shutting that engine down with its ENG MASTER stops the fuel flowing to it.',
      'The aircraft then lands as soon as possible on one engine.'],
    memo: [{ t: 'LAND ASAP', c: 'a' }],
    setup: function (s) { s.fuel.lo = 220; s.fuel.li = 3900; s.eng[0].fuelUsed = 3900; },
    steps: [
      MASTER,
      Q('What is the first sign of a fuel leak in cruise?', 'FOB falling faster than the fuel used shows, or a growing imbalance',
        ['A red FIRE light on the engine panel', 'A drop in cabin altitude', 'The ENG 1 N1 value rising'],
        'The fuel gauges and FOB do not agree with the fuel used. Compare them with the flight plan and look at the wing tanks on the SD.'),
      N('FUEL X FEED: KEEP CLOSED', 'w'),
      N('IF LEAK FROM ENGINE:', 'w'),
      A('THR LEVER 1', 'IDLE', THR1, { move: true, hint: 'Pedestal: thrust lever 1 to idle.', why: 'Thrust is taken off the engine before it is shut down.' }),
      A('ENG MASTER 1', 'OFF', FUEL_LEAK_ENG1, { pos: 'OFF', hint: 'Pedestal ENG panel: ENG MASTER 1 OFF.', why: 'The LP fuel valve closes and the leaking engine no longer takes fuel.',
        fx: function (s) { s.eng[0].master = false; s.eng[0].running = false; } }),
      Q('Why must the crossfeed stay closed with a leak?', 'It would send fuel from the good side towards the leaking side',
        ['It is needed to start the engine again', 'It dumps fuel overboard', 'It disables the fuel pumps'],
        'Open crossfeed lets the pumps on the intact side feed the leaking engine, so the whole fuel load would be lost.'),
      N('LAND ASAP', 'a'),
      N('FUEL CONSUMPT INCRSD', 'c', { after: true })
    ],
    sts: { left: [['LAND ASAP', 'a'], ['', 'c'], ['FUEL CONSUMPT INCRSD', 'c']], inop: ['ENG 1', 'GEN 1', 'FUEL PUMPS'] },
    statusQ: Q('Why is the engine shut down with the ENG MASTER and not left at idle?', 'Idle still burns fuel from the leaking line; OFF closes the LP valve',
      ['Idle would overheat the engine', 'ENG MASTER stops the leak by pressurising the tank', 'It lets the APU start'],
      'Shutting down with the ENG MASTER closes the fuel valves, so no more fuel runs towards the leak.')
  };
  // DRAFT END fuel-leak
  // DRAFT BEGIN fuel-imbalance
  var FUEL_IMBALANCE_XFEED = ['FUEL', 'X FEED', 1], FUEL_IMBALANCE_L1 = ['FUEL', '1', 1], FUEL_IMBALANCE_L2 = ['FUEL', '2', 2];
  var FUEL_IMBALANCE_R1 = ['FUEL', '1', 3], FUEL_IMBALANCE_R2 = ['FUEL', '2', 4];
  DRILLS['fuel-imbalance'] = {
    title: 'FUEL IMBALANCE', sysWord: 'FUEL', level: 2, sd: 'FUEL', phase: 'Cruise · FL350',
    brief: 'DRAFT (not checked against the FCOM): In cruise the left wing holds much less fuel than the right. The crew has ruled out a leak, so the cause is uneven feeding, and the fuel must be balanced to keep the centre of gravity and the controllability within limits.',
    learn: [
      'Each engine normally burns fuel from its own wing. If the engines burn unevenly (or a pump or the transfer works badly) one wing slowly ends up lighter than the other.',
      'Before balancing, check that the difference is not caused by a leak: compare the fuel on board with the fuel the flight plan and the fuel used say should remain.',
      'To balance, open the crossfeed and switch off the pumps of the lighter wing. The heavier wing then feeds both engines until the two sides are level again.',
      'Balancing is done with the crossfeed open only for as long as it takes. When the wings are level, the pumps come back on and the crossfeed is closed, so that each engine is again fed from its own side.'
    ],
    setup: function (s) { s.fuel = { lo: 450, li: 2300, ctr: 0, ri: 3900, ro: 690 }; },
    lights: [],
    memo: [],
    steps: [
      MASTER,
      N('FUEL L WING LIGHTER', 'a'),
      Q('What must be checked before the fuel is balanced?', 'That the imbalance is not caused by a fuel leak',
        ['That the centre tank is full', 'That the APU is running', 'That the fuel temperature is above -30 degrees'],
        'Pumping fuel across hides a leak and can feed it to the engines. If the total fuel on board is lower than expected, the leak procedure applies instead of balancing.'),
      A('FUEL X FEED', 'ON', [FUEL_IMBALANCE_XFEED], { why: 'Crossfeed open: both engines can now be fed from one wing.' }),
      A('L WING TK PUMP 1', 'OFF', [FUEL_IMBALANCE_L1], { why: 'The lighter wing stops feeding.' }),
      A('L WING TK PUMP 2', 'OFF', [FUEL_IMBALANCE_L2], { why: 'Both left pumps are off: the right wing now feeds both engines.' }),
      Q('Why are the pumps of the lighter wing the ones switched off?', 'The heavier wing then supplies both engines and gets lighter',
        ['The lighter wing needs to be kept as a reserve', 'The heavier wing pumps could overheat', 'It cools the fuel on that side'],
        'With the crossfeed open, the wing whose pumps are still running supplies both engines. Switching off the heavy side instead would make the imbalance worse.'),
      N('WHEN FUEL QTY BALANCED :', 'w', { after: true }),
      A('L WING TK PUMP 1+2', 'ON', [FUEL_IMBALANCE_L1, FUEL_IMBALANCE_L2], { sel: false, why: 'Both left pumps back on: each wing can again feed its own engine.', fx: function (s) { s.fuel = { lo: 690, li: 3100, ctr: 0, ri: 3100, ro: 690 }; } }),
      A('FUEL X FEED', 'OFF', [FUEL_IMBALANCE_XFEED], { sel: false, why: 'Crossfeed closed: each engine is fed from its own wing again.' }),
      Q('Why is the crossfeed closed again once the wings are level?', 'So each engine feeds from its own wing and a pump failure affects one side only',
        ['To save fuel', 'To transfer fuel from the centre tank', 'To keep the pumps cool'],
        'An open crossfeed ties the two sides together. Closed, the wings stay independent, which is the normal configuration.')
    ],
    sts: { left: [['', 'c']], inop: [] },
    statusQ: Q('What do you do if the fuel quantity still drops faster than expected after balancing?', 'Suspect a leak and follow the fuel leak procedure',
      ['Open the crossfeed again', 'Use the APU for the rest of the flight', 'Turn the centre tank pumps off'],
      'A quantity that keeps falling more than the fuel used explains is the sign of a leak, not of an imbalance.')
  };
  // DRAFT END fuel-imbalance
  // Each underlined alert on the E/WD is cleared with CLR, called by the PF and confirmed by
  // the PM, before the next alert's actions are done (owner's rule, 0.7.90). A 'clr' step goes
  // between them: after an alert listed above the title (top), and before each following alert
  // title in the procedure that has actions of its own. d.lastAlert names the alert the final CLR clears.
  function addClr(d) {
    if (d.level < 2) return;
    var out = [], name = null, main = false, steps = d.steps;
    function hasAct(from) {
      for (var k = from + 1; k < steps.length; k++) { if (isTitle(steps[k])) return false; if (steps[k].k === 'act') return true; }
      return false;
    }
    function isTitle(st) { return st.k === 'note' && !st.top && (st.word || st.alert); }
    // clr: an alert with no actions of its own that still needs its CLR (F/CTL ALTN LAW in EMER CONFIG)
    steps.forEach(function (st, i) {
      if (st.top && st.k === 'note' && st.word) name = st.word;
      else if (!main && !st.top && name && ['master', 'card', 'quiz'].indexOf(st.k) < 0) { out.push({ k: 'clr', name: name }); main = true; name = d.sysWord; }
      if (!main && !st.top && ['master', 'card', 'quiz'].indexOf(st.k) < 0) { main = true; name = d.sysWord; }
      if (isTitle(st) && (hasAct(i) || st.clr)) { out.push({ k: 'clr', name: name }); name = st.word || d.sysWord; }
      out.push(st);
    });
    d.steps = out; d.lastAlert = name || d.sysWord;
  }
  Object.keys(DRILLS).forEach(function (id) { DRILLS[id].id = id; addAnc(DRILLS[id]); addClr(DRILLS[id]); });

  // Menu: categories and entries. lvl: w overview, a caution, r warning.
  // drill: the drill id, or several to choose from. Entries without one are still to come.
  function E(title, lvl, drill) { return { title: title, lvl: lvl, drill: drill || null }; }
  var CATEGORIES = [
    ['MEMORY ITEMS', [E('EMER DESCENT [MEM]', 'r', 'emer-descent-mem'), E('UNRELIABLE SPEED [MEM]', 'a', 'unreliable-speed-mem'), E('STALL RECOVERY [MEM]', 'r', 'stall-recovery-mem'), E('STALL WARNING AT LIFTOFF [MEM]', 'r', 'stall-warning-at-liftoff-mem'),
      E('GPWS [MEM]', 'r', 'gpws-mem'), E('TCAS [MEM]', 'r', 'tcas-mem'), E('REACTIVE WINDSHEAR [MEM]', 'r', 'reactive-windshear-mem'), E('LOSS OF BRAKING [MEM]', 'r', 'loss-of-braking-mem')]],
    ['AIR', [E('BLEED 1+2 FAULT', 'a', 'bleed-1-2-fault'), E('PACK 1+2 FAULT', 'a', 'pack-1-2-fault')]],
    ['AUTO FLT', [E('FMGC SYSTEM OVERVIEW', 'w', 'fmgc-system-overview'), E('FAC FAULTS', 'a', ['afl-fac1', 'afl-fac12']), E('FCU FAULTS', 'a', ['afl-fcu1', 'afl-fcu12']), E('FMGC SINGLE FAULT', 'a', 'fmgc-single-fault'), E('DUAL FMGC FAILURE', 'a', 'afl-dual-fmgc')]],
    ['BRAKES', [E('BRAKES SYS OVERVIEW', 'w', 'brakes-sys-overview'), E('BRAKES SYS 1(2) FAULT', 'a', 'brk-sys1'), E('LOSS OF BRAKING [MEM]', 'r', 'loss-of-braking-mem')]],
    ['CAB PRESS', [E('EXCESSIVE CAB ALT', 'r', 'press-excess-alt'), E('CPC FAULTS', 'a', 'press-sys12')]],
    ['ELEC', [E('ELECTRICAL SYSTEM OVERVIEW', 'w', 'electrical-system-overview'), E('C/B TRIPPED', 'a', 'c-b-tripped'), E('AC BUS 1 FAULT', 'a', 'elec-ac-bus1'), E('AC BUS 2 FAULT', 'a', 'elec-ac-bus2'), E('AC ESS BUS FAULT', 'a', 'elec-ac-ess-bus-fault'), E('AC ESS BUS ALTN / SHED', 'a', ['elec-ac-ess-bus-alt', 'elec-ac-ess-bus-shed']), E('APU GEN FAULT', 'a', 'elec-apu-gen-fault'), E('BAT / BCL FAULTS', 'a', ['elec-bat-fault', 'elec-bat-off', 'elec-bcl-fault']), E('DC BAT BUS FAULT', 'a', 'elec-dc-bat-bus'), E('DC BUS 1 FAULT', 'a', 'elec-dc-bus1'), E('DC BUS 2 FAULT', 'a', 'elec-dc-bus2'), E('DC ESS BUS FAULT', 'a', 'elec-dc-ess'), E('ELEC EMER CONFIG', 'r', 'elec-emer')]],
    ['ENG', [E('ABN/NON-STD ENG START', 'a', 'abn-non-std-eng-start'), E('ENGINE MALFUNCTIONS', 'a', 'engine-malfunctions'), E('ALL ENG FAIL', 'r', 'all-eng-fail'), E('ENG FAIL IN CRUISE', 'a', 'eng-fail-in-cruise'), E('ENG FAIL AFTER V1', 'a', 'eng-fail-after-v1'),
      E('OEI APP AND LANDING', 'a', 'oei-app-and-landing'), E('OEI GO AROUND', 'a', 'oei-go-around'), E('OEI BLEED MANAGEMENT', 'a', 'oei-bleed-management'), E('TAILPIPE FIRE', 'a', 'tailpipe-fire'), E('THRUST LOCKED', 'a', 'thrust-locked'), E('TOGA LK', 'a', 'toga-lk'), E('THR LEVERS MANAGEMENT', 'a', 'thr-levers-management'), E('ENG RELIGHT', 'w', 'eng-relight'), E('HIGH ENGINE VIBRATION', 'w', 'eng-high-vibration'), E('ON GROUND - NON ENG SHUTDOWN', 'w', 'eng-non-shutdown'), E('ENG COMPRESSOR VANE', 'a', 'eng-compressor-vane'), E('ENG A/C FADEC SUPPLY', 'a', 'eng-fadec-supply')]],
    ['F/CTL', [E('F/CTL LAWS OVERVIEW', 'w', 'f-ctl-laws-overview'), E('ALTN / DIRECT LAW', 'a', ['fctl-altn-law', 'fctl-direct-law']), E('AIL SERVO FAULT', 'a', 'fctl-ail-servo'), E('ELAC FAULTS', 'a', ['fctl-elac1', 'fctl-elac12']), E('ELAC PITCH FAULTS', 'a', ['fctl-elac1-pitch', 'fctl-elac12-pitch']), E('ELEV SERVO FAULT', 'a', 'fctl-elev-servo'), E('FCDC FAULTS', 'a', ['fctl-fcdc1', 'fctl-fcdc12']), E('FLAP ATTACH SENSOR', 'a', 'fctl-flap-attach'), E('FLAPS FAULT', 'a', 'fctl-flaps-fault'), E('FLAP LVR NOT ZERO', 'a', 'fctl-flap-lvr'), E('FLAP SYS FAULT', 'a', 'fctl-flap-sys1'), E('GND SPLR FAULTS', 'a', ['fctl-gnd-splr5', 'fctl-gnd-splr12', 'fctl-gnd-splr-not-armed']), E('ELEVATOR FAULTS', 'a', 'elevator-faults'), E('RUDDER JAM', 'w', 'rudder-jam'), E('SEC FAULTS', 'a', ['fctl-sec1', 'fctl-sec2', 'fctl-sec3', 'fctl-sec12', 'fctl-sec13']), E('SLATS OR FLAPS JAMMED', 'a', 'slats-or-flaps-jammed'), E('STABILISER JAM', 'w', 'stabiliser-jam'), E('TAKEOVER PB', 'w', 'takeover-pb')]],
    ['FUEL', [E('FUEL IMBALANCE', 'a', 'fuel-imbalance'), E('FUEL LEAK', 'a', 'fuel-leak'), E('FUEL OVERREAD', 'a', 'fuel-overread'), E('FUEL TEMPERATURE', 'a', 'fuel-temp'), E('GRAVITY FUEL FEEDING', 'a', 'fuel-gravity-feeding')]],
    ['HYD', [E('HYD SYSTEM OVERVIEW', 'w', 'hyd-overview'), E('HYD SINGLE FAILURES', 'a', ['hyd-g-rsvr', 'hyd-g-pump', 'hyd-g-ovht', 'hyd-g-air', 'hyd-b-lopr', 'hyd-b-lvl', 'hyd-b-ovht', 'hyd-b-air', 'hyd-y-pump', 'hyd-y-elec', 'hyd-y-lvl', 'hyd-y-ovht', 'hyd-y-air']),
      E('HYD PTU FAULT', 'a', 'hyd-ptu'), E('HYD RAT FAULT', 'a', 'hyd-rat'),
      E('HYD B+Y', 'r', 'hyd-by'), E('HYD G+B', 'r', 'hyd-gb'), E('HYD G+Y', 'r', 'hyd-gy')]],
    ['LG', [E('L/G GRAVITY EXTENSION', 'a', 'lg-gravity-extension'), E('LANDING WITH ABNORMAL L/G', 'a', 'lg-abnormal-landing'), E('LGCIU FAULTS', 'a', 'lg-lgciu-faults'), E('NWS FAULT', 'a', 'lg-nws-fault'), E('TAXI WITH DEFLATED TIRE', 'a', 'lg-deflated-tire')]],
    ['MISC', [E('EMER DESCENT [MEM]', 'r', 'emer-descent-mem'), E('EMER EVAC', 'r', 'emer-evac'), E('EMER LANDING ALL ENG FAILURE', 'r', 'emer-landing-all-eng-failure'), E('OVERWEIGHT LANDING', 'a', 'overweight-landing'), E('REJECTED TAKEOFF', 'a', 'rejected-takeoff'),
      E('STALL RECOVERY [MEM]', 'r', 'stall-recovery-mem'), E('STALL WARNING AT LIFTOFF [MEM]', 'r', 'stall-warning-at-liftoff-mem'), E('SYSTEM RESET', 'a', 'system-reset'), E('VOLCANIC ASH ENCOUNTER', 'a', 'volcanic-ash-encounter')]],
    ['NAV', [E('ADIRS SYSTEM OVERVIEW', 'w', 'adirs-system-overview'), E('ADR FAULTS', 'a', ['nav-adr-faults', 'nav-adr-12-fault', 'nav-adr-123-fault']), E('ADR DISAGREE', 'a', 'nav-adr-disagree'), E('IR FAULTS', 'a', ['nav-ir-faults', 'nav-ir-12-fault']), E('IR DISAGREE', 'a', 'nav-ir-disagree'), E('IR ALIGNMENT IN ATT MODE', 'w', 'nav-ir-alignment-att'),
      E('UNRELIABLE SPEED [MEM]', 'a', 'unreliable-speed-mem'), E('IAS DISCREPANCY', 'a', 'nav-ias-discrepancy'), E('ALTI DISCREPANCY', 'a', 'nav-alti-discrepancy'), E('ATT DISCREPANCY', 'a', 'nav-att-discrepancy'), E('HDG DISCREPANCY', 'a', 'nav-hdg-discrepancy'), E('BARO REF DISCREPANCY', 'a', 'nav-baro-ref-discrepancy'),
      E('AOA FAULT', 'a', 'nav-aoa-fault'), E('ATC/XPDR FAULTS', 'a', ['nav-atc-xpdr-1-fault', 'nav-atc-xpdr-12-fault', 'nav-atc-xpdr-stby']), E('FM/GPS POS DISAGREE', 'a', 'nav-fm-gps-pos-disagree'), E('GPS FAULT', 'a', 'nav-gps-fault'), E('GPWS FAULTS', 'a', ['nav-gpws-fault', 'nav-gpws-terr-det-fault']),
      E('ILS FAULT', 'a', 'nav-ils-fault'), E('LS TUNING DISAGREE', 'a', 'nav-ls-tuning-disagree'), E('PRED W/S DET FAULT', 'a', 'nav-pred-ws-det-fault'), E('RA FAULTS', 'a', ['nav-ra-1-fault', 'nav-ra-faults']), E('RA DEGRADED', 'a', 'nav-ra-degraded'), E('TCAS FAULTS', 'a', ['nav-tcas-fault', 'nav-tcas-stby'])]],
    ['OVERSPEED', [E('OVERSPEED', 'a', 'overspeed')]],
    ['RECORDER', [E('RECORDER DFDR FAULT', 'a', 'recorder-dfdr-fault'), E('RECORDER SYS FAULT', 'a', 'recorder-sys-fault')]],
    ['SMOKE', [E('SMOKE/FUMES/AVNCS SMOKE', 'r', 'smoke-fumes-avncs-smoke'), E('CARGO SMOKE', 'r', 'cargo-smoke')]],
    ['SURV', [E('GPWS [MEM]', 'r', 'gpws-mem'), E('TCAS [MEM]', 'r', 'tcas-mem'), E('PREDICTIVE WINDSHEAR', 'a', 'predictive-windshear'), E('REACTIVE WINDSHEAR [MEM]', 'r', 'reactive-windshear-mem')]],
    // Owner's request (0.7.39): the gear and brakes failures with WHEEL page indications go here;
    // drills to come from the owner's ECAM pages.
    ['WHEEL', [E('WHEEL TIRE DAMAGE SUSPECTED', 'a', 'wheel-tire-damage-suspected'), E('L/G LGCIU 1(2) FAULT', 'a', 'l-g-lgciu-1-2-fault'), E('L/G GEAR UPLOCK FAULT', 'a', 'l-g-gear-uplock-fault'), E('BRAKES BSCU CH 1(2) FAULT', 'a', 'brakes-bscu-ch-1-2-fault'), E('BRAKES RELEASED', 'a', 'brakes-released')]]
  ];

  // General ECAM handling questions for the Questions Bank.
  var GENERAL = [
    Q('A red ECAM warning comes with MASTER WARN and the continuous repetitive chime. What level is it?', 'Level 3: an emergency needing immediate action',
      ['Level 2: an abnormal needing crew awareness', 'Level 1: monitoring only', 'An advisory'],
      'Level 3 (red, MASTER WARN, continuous repetitive chime) needs immediate action. Level 2 (amber, MASTER CAUT, single chime) needs awareness. Level 1 (amber, no master light or chime) needs monitoring.'),
    Q('Which colour does the ECAM use for the actions to carry out?', 'Cyan', ['Green', 'White', 'Magenta'],
      'Cyan: actions and limitations. Green: normal operation. Amber: cautions. Red: warnings. White: titles and remarks.'),
    Q('Who reads and carries out the ECAM actions?', 'The PM, on the PF\'s command', ['The PF', 'Always the Captain', 'Whoever spots the warning first'],
      'The PF flies the aircraft and handles navigation and communication; the PM reads and does the ECAM actions, asking for confirmation where it is needed.'),
    Q('Which actions need confirmation from both pilots before they are done?', 'Thrust lever, ENG MASTER, fire pushbutton, IR and IDG', ['Any overhead pushbutton', 'Only the fire pushbutton', 'Only actions below 10 000 ft'],
      'These actions are critical or cannot be undone in flight, so the PM announces them and the PF confirms first.'),
    Q('When is CLR pressed after a failure?', 'When all actions are done and both pilots agree', ['As soon as the warning appears', 'Before the procedure is read', 'Only on the ground'],
      'The PM asks "Clear?" and the PF checks before agreeing. Clearing too early can hide actions not yet done.'),
    Q('What comes after the procedure of a failure is cleared?', 'Any secondary failures (marked *), then the STATUS page', ['The CRUISE page straight away', 'The E/WD goes blank', 'The ENG page'],
      'ECAM works through the alerts, then shows each secondary failure (for example *WHEEL, *F/CTL) on its SD page, then STATUS for review before the last CLR.'),
    Q('What does EMER CANC do for an amber caution?', 'Cancels it for the rest of the flight; it can be brought back with RCL', ['Cancels it until the next flight phase', 'Resets the failed system', 'Clears the STATUS page'],
      'EMER CANC is for spurious alerts. A cancelled caution is listed on STATUS as CANCELLED CAUTION and can be recalled with RCL.'),
    Q('What does a red LAND ASAP mean?', 'Land at the nearest airport where a safe landing can be made', ['Consider landing at the nearest suitable airport', 'Return to the departure airport', 'Continue to destination'],
      'Red LAND ASAP: land at the nearest suitable airport where a safe landing can be made. Amber LAND ASAP: consider landing at the nearest suitable airport.'),
    Q('From what height can the ECAM actions be started after take-off?', '400 ft AGL, with the flight path under control', ['1000 ft AGL', '1500 ft AGL', 'Straight after lift-off'],
      'Apart from silencing the aural warning, ECAM actions are not started below 400 ft AGL.'),
    Q('What does the STS indication at the bottom of the E/WD mean?', 'There is STATUS information to review', ['A system is on standby', 'The aircraft is stable', 'A caution was cancelled'],
      'STS reminds the crew that the STATUS page has content. Press STS on the ECAM control panel to see it.')
  ];

  // Every question, grouped by menu category, for the Questions Bank.
  function questions() {
    var out = [['GENERAL ECAM', GENERAL.slice()]];
    CATEGORIES.forEach(function (c) {
      var qs = [];
      c[1].forEach(function (e) {
        [].concat(e.drill || []).forEach(function (id) {
          var d = DRILLS[id];
          function add(q) { if (q && qs.indexOf(q) < 0) qs.push(Object.assign({ from: d.title }, q)); }
          d.steps.forEach(function (st) { if (st.k === 'quiz') add(st); });
          (d.seq || []).forEach(function (g) { add(g.q); });
          add(d.statusQ);
        });
      });
      if (qs.length) out.push([c[0], qs]);
    });
    return out;
  }

  window.ECAM_FAILURES = { DRILLS: DRILLS, CATEGORIES: CATEGORIES, questions: questions };
})();

import { Question, ShowSettings, Team } from './types';

export function createDefaultSettings(): ShowSettings {
  return {
    roomPin: '1000',
    adminPassword: 'one2026',
    showQuestionOnPlay: true,
    autoAnswerTimerSec: 10,
    autoAnswerTimerEnabled: true,
    defaultPointsCorrect: 10,
    defaultPointsWrong: -5,
    showTitle: 'ONE | Aayirathil Oruvan',
  };
}

export function createDefaultTeams(): Team[] {
  return [
    {
      id: 1,
      name: 'Malabar Beacon',
      zone: 'North Kerala Zone',
      color: '#F59E0B', // Gold
      score: 0,
      lockedOut: false,
      lifelines: { audience_poll: 'available', meet_a_friend: 'available' },
      connectedDevices: [],
    },
    {
      id: 2,
      name: 'Kochi Harbour',
      zone: 'Ernakulam Zone',
      color: '#3B82F6', // Electric Blue
      score: 0,
      lockedOut: false,
      lifelines: { audience_poll: 'available', meet_a_friend: 'available' },
      connectedDevices: [],
    },
    {
      id: 3,
      name: 'Kottayam Cedars',
      zone: 'Central Travancore Zone',
      color: '#10B981', // Emerald
      score: 0,
      lockedOut: false,
      lifelines: { audience_poll: 'available', meet_a_friend: 'available' },
      connectedDevices: [],
    },
    {
      id: 4,
      name: 'Thrissur Flame',
      zone: 'Central Kerala Zone',
      color: '#F43F5E', // Coral / Rose
      score: 0,
      lockedOut: false,
      lifelines: { audience_poll: 'available', meet_a_friend: 'available' },
      connectedDevices: [],
    },
    {
      id: 5,
      name: 'Trivandrum Crown',
      zone: 'South Kerala Zone',
      color: '#8B5CF6', // Violet
      score: 0,
      lockedOut: false,
      lifelines: { audience_poll: 'available', meet_a_friend: 'available' },
      connectedDevices: [],
    },
    {
      id: 6,
      name: 'High Range Witness',
      zone: 'Idukki & Wayanad Zone',
      color: '#06B6D4', // Cyan
      score: 0,
      lockedOut: false,
      lifelines: { audience_poll: 'available', meet_a_friend: 'available' },
      connectedDevices: [],
    },
  ];
}

export function createSampleQuestions(): Question[] {
  return [
    // =========================================================================
    // LIFELINE ROUND (8 Questions)
    // =========================================================================
    {
      id: 'q-life-1',
      bank: 'lifeline',
      order: 1,
      category: 'Jesus Youth Heritage',
      questionText:
        'In which year did the Jesus Youth movement receive formal Vatican recognition as an International Private Association of the Faithful?',
      options: {
        A: '2008',
        B: '2012',
        C: '2016',
        D: '2019',
      },
      correctAnswer: 'C',
      cueNotes: 'Play gentle suspense bed after reading options.',
      hostNotes:
        'The Pontifical Council for the Laity granted recognition on May 20, 2016 — a historic milestone for a movement born in Kerala.',
      pointsCorrect: 10,
      pointsWrong: 0,
      defaultTimerSeconds: 45,
    },
    {
      id: 'q-life-2',
      bank: 'lifeline',
      order: 2,
      category: 'Scripture & Malayalam',
      questionText:
        '“ആയിരത്തിൽ ഒരുവൻ” (Aayirathil Oruvan) — In the Book of Job (33:23), what role does the "one in a thousand" angel/mediator perform?',
      options: {
        A: 'Leads the army into battle',
        B: 'Declares what is right for a person and mediates grace',
        C: 'Builds the temple of Jerusalem',
        D: 'Blows the trumpet of jubilee',
      },
      correctAnswer: 'B',
      cueNotes: 'Pause to highlight the Malayalam title connection with ONE.',
      hostNotes:
        'Job 33:23 speaks of an angel, a mediator, one among a thousand, to declare to a person what is right for them.',
      pointsCorrect: 10,
      pointsWrong: 0,
      defaultTimerSeconds: 45,
    },
    {
      id: 'q-life-3',
      bank: 'lifeline',
      order: 3,
      category: 'Six Pillars of Jesus Youth',
      questionText:
        'Which of the following is NOT one of the traditional Six Pillars of the Jesus Youth lifestyle?',
      options: {
        A: 'Daily Personal Prayer',
        B: 'Word of God',
        C: 'Option for the Poor',
        D: 'Monastic Silence',
      },
      correctAnswer: 'D',
      cueNotes: 'Remind audience of the Six Pillars after reveal.',
      hostNotes:
        'The Six Pillars are: Daily Personal Prayer, Word of God, Sacraments, Fellowship, Evangelisation, and Option for the Poor.',
      pointsCorrect: 10,
      pointsWrong: 0,
      defaultTimerSeconds: 45,
    },
    {
      id: 'q-life-4',
      bank: 'lifeline',
      order: 4,
      category: 'Kerala Church History',
      questionText:
        'According to St. Thomas Christian tradition, at which ancient port did Apostle St. Thomas first land in Kerala in AD 52?',
      options: {
        A: 'Muziris (Kodungallur / Maliankara)',
        B: 'Vizhinjam',
        C: 'Beypore',
        D: 'Alappuzha',
      },
      correctAnswer: 'A',
      cueNotes: 'Good crowd warm-up question.',
      hostNotes:
        'Tradition holds St. Thomas landed at Maliankara near Muziris (Kodungallur) in AD 52 and established the Ezharappallikal.',
      pointsCorrect: 10,
      pointsWrong: 0,
      defaultTimerSeconds: 45,
    },
    {
      id: 'q-life-5',
      bank: 'lifeline',
      order: 5,
      category: 'Biblical Leadership',
      questionText:
        'Which Old Testament leader famously prayed, "Give your servant a discerning heart to govern your people and to distinguish between right and wrong"?',
      options: {
        A: 'King David',
        B: 'King Solomon',
        C: 'Nehemiah',
        D: 'Joshua',
      },
      correctAnswer: 'B',
      cueNotes: 'Read slowly with emphasis on "discerning heart".',
      hostNotes:
        '1 Kings 3:9 — Solomon asked for wisdom (leb shomea, a listening heart) rather than wealth or long life.',
      pointsCorrect: 10,
      pointsWrong: 0,
      defaultTimerSeconds: 45,
    },
    {
      id: 'q-life-6',
      bank: 'lifeline',
      order: 6,
      category: 'Kerala Saints & Heritage',
      questionText:
        'വിശുദ്ധ ചാവറ കുര്യാക്കോസ് ഏലിയാസ് (St. Kuriakose Elias Chavara) founded which pioneering Malayalam printing press in 1846?',
      options: {
        A: 'Deepika Press, Kottayam',
        B: 'St. Joseph’s Press, Mannanam',
        C: 'Carmel Press, Ernakulam',
        D: 'Malankara Press, Pala',
      },
      correctAnswer: 'B',
      cueNotes: 'Check Malayalam rendering on main LED wall.',
      hostNotes:
        'St. Chavara built a wooden printing press at Mannanam in 1846, pioneering Catholic publishing and education across Kerala.',
      pointsCorrect: 10,
      pointsWrong: 0,
      defaultTimerSeconds: 45,
    },
    {
      id: 'q-life-7',
      bank: 'lifeline',
      order: 7,
      category: 'Church History',
      questionText:
        'Which Ecumenical Council formulated the first part of the Nicene Creed in AD 325?',
      options: {
        A: 'Council of Chalcedon',
        B: 'Council of Ephesus',
        C: 'First Council of Nicaea',
        D: 'Council of Trent',
      },
      correctAnswer: 'C',
      cueNotes: 'Highlight the 1700th anniversary context if relevant.',
      hostNotes:
        'The First Council of Nicaea (AD 325) affirmed the divinity of Christ and drafted the foundational Nicene Creed.',
      pointsCorrect: 10,
      pointsWrong: 0,
      defaultTimerSeconds: 45,
    },
    {
      id: 'q-life-8',
      bank: 'lifeline',
      order: 8,
      category: 'New Testament Mission',
      questionText:
        'In the Acts of the Apostles, in which city were the disciples of Jesus first called "Christians"?',
      options: {
        A: 'Jerusalem',
        B: 'Antioch',
        C: 'Corinth',
        D: 'Ephesus',
      },
      correctAnswer: 'B',
      cueNotes: 'Final Lifeline Round question — invite Audience Poll if remaining!',
      hostNotes:
        'Acts 11:26 — "The disciples were called Christians first at Antioch," the vibrant missionary hub of the early Church.',
      pointsCorrect: 10,
      pointsWrong: 0,
      defaultTimerSeconds: 45,
    },

    // =========================================================================
    // BUZZER ROUND (8 Questions)
    // =========================================================================
    {
      id: 'q-buzz-1',
      bank: 'buzzer',
      order: 1,
      category: 'Fast Finger Bible',
      questionText:
        'How many baskets of leftover broken pieces were gathered after Jesus fed the five thousand with five loaves and two fish?',
      options: {
        A: '7 baskets',
        B: '10 baskets',
        C: '12 baskets',
        D: '14 baskets',
      },
      correctAnswer: 'C',
      cueNotes: 'ARM BUZZER as soon as question appears on screen!',
      hostNotes:
        '12 baskets for the feeding of the 5,000 (Matthew 14:20); 7 baskets for the feeding of the 4,000.',
      pointsCorrect: 10,
      pointsWrong: -5,
      defaultTimerSeconds: 20,
    },
    {
      id: 'q-buzz-2',
      bank: 'buzzer',
      order: 2,
      category: 'ONE Leadership',
      questionText:
        'In Jesus’ High Priestly Prayer (John 17:21), what is the ultimate purpose of His prayer "that all of them may be ONE"?',
      options: {
        A: 'So that the temple may be rebuilt',
        B: 'So that the world may believe that the Father sent Him',
        C: 'So that Israel may conquer Rome',
        D: 'So that the disciples would never face trials',
      },
      correctAnswer: 'B',
      cueNotes: 'Theme anchor question for ONE — emphasize unity for mission!',
      hostNotes:
        'John 17:21 — "That all of them may be one... so that the world may believe that you have sent me."',
      pointsCorrect: 10,
      pointsWrong: -5,
      defaultTimerSeconds: 20,
    },
    {
      id: 'q-buzz-3',
      bank: 'buzzer',
      order: 3,
      category: 'Kerala Heritage',
      questionText:
        'Which river in Kerala is historically known as the "Nila" and has inspired centuries of Malayalam literature?',
      options: {
        A: 'Periyar',
        B: 'Pamba',
        C: 'Bharathapuzha',
        D: 'Chaliyar',
      },
      correctAnswer: 'C',
      cueNotes: 'Watch for rapid buzzes from Malabar & Central Kerala teams!',
      hostNotes:
        'Bharathapuzha (Nila) is Kerala’s second-longest river and a cultural cradle of Malayalam poetry and arts.',
      pointsCorrect: 10,
      pointsWrong: -5,
      defaultTimerSeconds: 20,
    },
    {
      id: 'q-buzz-4',
      bank: 'buzzer',
      order: 4,
      category: 'Jesus Youth Mission',
      questionText:
        'What is the name of the iconic year-long full-time missionary training and outreach program of Jesus Youth?',
      options: {
        A: 'Fulltimers Program',
        B: 'Youth Corps',
        C: 'Mission 365',
        D: 'Discipleship Track',
      },
      correctAnswer: 'A',
      cueNotes: 'Celebrate any Fulltimers in the 1,000-leader audience!',
      hostNotes:
        'The Jesus Youth Fulltimers Program invites young adults to dedicate one full year to formation and mission.',
      pointsCorrect: 10,
      pointsWrong: -5,
      defaultTimerSeconds: 20,
    },
    {
      id: 'q-buzz-5',
      bank: 'buzzer',
      order: 5,
      category: 'Scripture & Malayalam',
      questionText:
        '“യേശു കർത്താവാണ്” — Which New Testament epistle contains the early Christian hymn declaring that at the name of Jesus every knee should bow and every tongue confess that Jesus Christ is Lord?',
      options: {
        A: 'Romans',
        B: 'Philippians',
        C: 'Hebrews',
        D: '1 Peter',
      },
      correctAnswer: 'B',
      cueNotes: 'High-energy buzzer question — keep 10s answer timer ready.',
      hostNotes:
        'Philippians 2:5–11 — The Kenosis (self-emptying) hymn of Christ.',
      pointsCorrect: 10,
      pointsWrong: -5,
      defaultTimerSeconds: 20,
    },
    {
      id: 'q-buzz-6',
      bank: 'buzzer',
      order: 6,
      category: 'Church History',
      questionText:
        'Who was the first canonized female saint from India, born in Bharananganam, Kerala?',
      options: {
        A: 'St. Euphrasia',
        B: 'St. Mariam Thresia',
        C: 'St. Alphonsa',
        D: 'St. Teresa of Calcutta',
      },
      correctAnswer: 'C',
      cueNotes: 'Classic fast-buzzer question — watch for false starts!',
      hostNotes:
        'St. Alphonsa of the Immaculate Conception (1910–1946) was canonized by Pope Benedict XVI on October 12, 2008.',
      pointsCorrect: 10,
      pointsWrong: -5,
      defaultTimerSeconds: 20,
    },
    {
      id: 'q-buzz-7',
      bank: 'buzzer',
      order: 7,
      category: 'Gospel Portraits',
      questionText:
        'Which of the four Evangelists was a physician and also authored the Acts of the Apostles?',
      options: {
        A: 'Matthew',
        B: 'Mark',
        C: 'Luke',
        D: 'John',
      },
      correctAnswer: 'C',
      cueNotes: 'Fast pace — move straight to reveal after scoring.',
      hostNotes:
        'St. Luke, called "our dear friend Luke, the doctor" in Colossians 4:14, wrote both the Gospel of Luke and Acts.',
      pointsCorrect: 10,
      pointsWrong: -5,
      defaultTimerSeconds: 20,
    },
    {
      id: 'q-buzz-8',
      bank: 'buzzer',
      order: 8,
      category: 'Final Buzzer Decider',
      questionText:
        'In 1 Corinthians 12, St. Paul compares the Church with its many diverse ministries and gifts to what unified reality?',
      options: {
        A: 'One Body with many members',
        B: 'One Mountain with many streams',
        C: 'One City with twelve gates',
        D: 'One Ship with many oars',
      },
      correctAnswer: 'A',
      cueNotes: 'Final Buzzer question — trigger suspense bed before reveal!',
      hostNotes:
        '1 Corinthians 12:12 — "Just as a body, though one, has many parts, but all its many parts form one body, so it is with Christ."',
      pointsCorrect: 15,
      pointsWrong: -5,
      defaultTimerSeconds: 20,
    },

    // =========================================================================
    // HIDDEN TIEBREAKER BANK (4 Questions — Admin-only until pushed)
    // =========================================================================
    {
      id: 'q-tie-1',
      bank: 'tiebreaker',
      order: 1,
      category: 'Sudden Death — Bible',
      questionText:
        'Which prophet challenged the prophets of Baal on Mount Carmel, praying for fire from heaven to turn the hearts of the people back to God?',
      options: {
        A: 'Elisha',
        B: 'Elijah',
        C: 'Isaiah',
        D: 'Jeremiah',
      },
      correctAnswer: 'B',
      cueNotes: 'TIEBREAKER #1 — Arm buzzer cleanly and remind teams of sudden death.',
      hostNotes: '1 Kings 18 — Prophet Elijah on Mount Carmel.',
      pointsCorrect: 10,
      pointsWrong: -5,
      defaultTimerSeconds: 15,
    },
    {
      id: 'q-tie-2',
      bank: 'tiebreaker',
      order: 2,
      category: 'Sudden Death — Kerala Church',
      questionText:
        'Which historic 1653 oath at Mattancherry, Kochi was a defining moment in the history of the St. Thomas Christians of Kerala?',
      options: {
        A: 'Coonan Cross Oath (കൂനൻ കുരിശ് സത്യം)',
        B: 'Synod of Diamper',
        C: 'Pala Proclamation',
        D: 'Malankara Accord',
      },
      correctAnswer: 'A',
      cueNotes: 'TIEBREAKER #2 — Includes Malayalam phrase for dramatic impact.',
      hostNotes:
        'The Coonan Cross Oath (Koonan Kurishu Satyam) took place on January 3, 1653 at Mattancherry.',
      pointsCorrect: 10,
      pointsWrong: -5,
      defaultTimerSeconds: 15,
    },
    {
      id: 'q-tie-3',
      bank: 'tiebreaker',
      order: 3,
      category: 'Sudden Death — Scripture',
      questionText:
        'Which book of the Bible has the shortest chapter (only 2 verses) right near the center of Scripture?',
      options: {
        A: 'Proverbs',
        B: 'Psalms (Psalm 117)',
        C: 'Obadiah',
        D: '3 John',
      },
      correctAnswer: 'B',
      cueNotes: 'TIEBREAKER #3 — High-tension decider.',
      hostNotes:
        'Psalm 117 has just two verses, calling all nations and peoples to praise the Lord!',
      pointsCorrect: 10,
      pointsWrong: -5,
      defaultTimerSeconds: 15,
    },
    {
      id: 'q-tie-4',
      bank: 'tiebreaker',
      order: 4,
      category: 'Sudden Death — Leadership',
      questionText:
        'In the Gospel of Mark (10:45), Jesus defines true leadership by saying the Son of Man did not come to be served, but to:',
      options: {
        A: 'Rule the nations with an iron scepter',
        B: 'Serve, and to give His life as a ransom for many',
        C: 'Sit on the throne of David in Jerusalem',
        D: 'Teach parables in the synagogues',
      },
      correctAnswer: 'B',
      cueNotes: 'TIEBREAKER #4 — Servant leadership finale for 1,000 leaders.',
      hostNotes:
        'Mark 10:45 — The gold standard of servant leadership for every Jesus Youth leader.',
      pointsCorrect: 10,
      pointsWrong: -5,
      defaultTimerSeconds: 15,
    },
  ];
}

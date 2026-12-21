export const careerRecords = [
  {
    id: 'ramapo', harmony: 'hope', marker: 'Ramapo', date: 'Dec 2017 - May 2021',
    title: 'Student Data Analyst', institution: 'Center for Student Success, Ramapo College of New Jersey',
    place: 'Mahwah, NJ',
    passages: [
      ['Early intervention', 'Developed a prototype that combined academic performance and student feedback to help advisors identify students who needed support sooner.'],
      ['Advising strategy', 'Analyzed academic and non-academic records across departments and recommended where to direct advising time and resources.'],
      ['Reporting automation', 'Automated recurring data preparation with scripts and spreadsheet macros, reducing manual work on institutional reports.'],
    ],
  },
  {
    id: 'americaneagle', harmony: 'belief', marker: 'Americaneagle.com', date: 'Jul 2021 - Apr 2024',
    title: 'Web Application Developer', institution: 'Americaneagle.com', place: 'Des Plaines, IL',
    passages: [
      ['Technical delivery', 'Led project estimation, translated client requirements into engineering tasks, and coordinated releases across distributed teams.'],
      ['EOS One: Kudos Coin', 'Earned this quarterly award for outstanding performance in week one. Recognized for commitment to excellence, honest communication, and adaptability.', {
        src: new URL('../assets/eos-one-kudos.png', import.meta.url).href,
        alt: 'Americaneagle.com Kudos Coin beside the handwritten recognition for Prerak Pandey on the EOS One project.',
      }],
      ['United Methodist Church: publishing reliability', 'Built a Sitecore extension that cleared the CDN cache automatically on publication, reducing manual resets and improving release reliability.'],
      ['Westfield Insurance: headless architecture', 'Used Sitecore JSS and GraphQL to retrieve page layouts and dictionary entries for the Next.js application during the Sitecore 10.3 upgrade.'],
      ['Westfield Insurance: personalization', 'Contributed to the integration of Sitecore CDP and XM Cloud, enabling editors to tailor content to different audiences.'],
      ['Publishing infrastructure', 'Configured Sitecore Publishing Service and its companion module on Sitecore 10.2. Supported CI/CD and deployment reporting across Sitecore 9 and 10.'],
    ],
  },
];

export const leadershipRecords = [
  {
    id: 'sports-club', harmony: 'courage', date: '2014 - 2016', title: 'President- St. Xaviers Sports Club',
    institution: 'St Xaviers Sports Club', place: 'Kathmandu, Nepal',
  },
  {
    id: 'orientation', harmony: 'kindness', date: '2019 - 2021', title: 'Peer Facilitator & Orientation Leader',
    institution: 'Ramapo College of New Jersey',
  },
  {
    id: 'sigma-alpha-pi', harmony: 'love', date: '2019 - 2021', title: 'Founding Chapter President - Sigma Alpha Pi Chapter at Ramapo College',
    institution: 'The National Society of Leadership and Success, Sigma Alpha Pi',
    campus: 'Ramapo College of New Jersey',
  },
];

export const degreeRecord = {
  id: 'computer-science', harmony: 'knowledge', marker: 'Ramapo College', date: 'September 2017 - June 2021',
  title: 'Bachelor of Science in Computer Science', institution: 'Ramapo College of New Jersey', place: 'Mahwah, NJ',
  passages: [
    ['Applied computer science', 'Evaluated whether student feedback could signal a need for academic support before grades declined.'],
    ['Campus leadership', 'Served as founding president of Ramapo\'s Sigma Alpha Pi chapter of the National Society of Leadership and Success.'],
    ['Peer mentorship', 'Guided incoming students through the transition to college as a peer facilitator and orientation leader.'],
  ],
};

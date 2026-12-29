// Line icons on a 24 x 24 grid. They take the colour of the text around them.
const PATHS: Record<string, string> = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  search: 'M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM15.5 15.5L20 20',
  chart: 'M4 4v16h16M8 15l4-5 3 3 5-7',
  waves: 'M3 8c3-3 6 3 9 0s6 3 9 0M3 13c3-3 6 3 9 0s6 3 9 0M3 18c3-3 6 3 9 0s6 3 9 0',
  star: 'M12 4l2.5 5.1 5.5.8-4 3.9.9 5.6-4.9-2.7-4.9 2.7.9-5.6-4-3.9 5.5-.8z',
  target: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  people: 'M12 8.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM3 19c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M16 5.8a3 3 0 0 1 0 5.4M18 14c2 .8 3 2.5 3 5',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 20c0-4 3.5-6 8-6s8 2 8 6',
  review: 'M4 5h16v11h-9l-5 4v-4H4zM8 9h8M8 12h5',
  sliders: 'M4 7h8M16 7h4M4 17h4M12 17h8M16 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM12 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  flag: 'M5 21V4h13l-3 4 3 4H5',
  plus: 'M12 5v14M5 12h14',
  menu: 'M4 7h16M4 12h16M4 17h16',
};
export const Icon = ({ name }: { name: string }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden><path d={PATHS[name]} /></svg>;

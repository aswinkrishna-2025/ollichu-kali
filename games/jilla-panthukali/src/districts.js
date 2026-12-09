// Kerala's 14 districts, north to south order is used on the map; the picker uses south to north.
export const DISTRICTS = [
  {id: 'tvm', en: 'Thiruvananthapuram', ml: 'തിരുവനന്തപുരം', short: 'TVM', c1: '#1f4fbf', c2: '#ffd23f', tag: 'തലസ്ഥാനം'},
  {id: 'klm', en: 'Kollam', ml: 'കൊല്ലം', short: 'KLM', c1: '#b3122e', c2: '#ffffff', tag: 'കശുവണ്ടിയുടെ നാട്'},
  {id: 'pta', en: 'Pathanamthitta', ml: 'പത്തനംതിട്ട', short: 'PTA', c1: '#2e7d32', c2: '#ffeb3b', tag: 'മലകളുടെ മടിത്തട്ട്'},
  {id: 'alp', en: 'Alappuzha', ml: 'ആലപ്പുഴ', short: 'ALP', c1: '#00a6c8', c2: '#0b2545', tag: 'കിഴക്കിന്റെ വെനീസ്'},
  {id: 'ktm', en: 'Kottayam', ml: 'കോട്ടയം', short: 'KTM', c1: '#6a1b9a', c2: '#f5f5f5', tag: 'അക്ഷര നഗരി'},
  {id: 'idk', en: 'Idukki', ml: 'ഇടുക്കി', short: 'IDK', c1: '#1b5e20', c2: '#a5d6a7', tag: 'മലനാട്'},
  {id: 'ekm', en: 'Ernakulam', ml: 'എറണാകുളം', short: 'EKM', c1: '#0d1b4c', c2: '#ff6f3c', tag: 'അറബിക്കടലിന്റെ റാണി'},
  {id: 'tsr', en: 'Thrissur', ml: 'തൃശ്ശൂർ', short: 'TSR', c1: '#ff7a00', c2: '#7a0019', tag: 'പൂരങ്ങളുടെ നാട്'},
  {id: 'pkd', en: 'Palakkad', ml: 'പാലക്കാട്', short: 'PKD', c1: '#c9a400', c2: '#1d3b14', tag: 'കേരളത്തിന്റെ നെല്ലറ'},
  {id: 'mlp', en: 'Malappuram', ml: 'മലപ്പുറം', short: 'MLP', c1: '#00875a', c2: '#ffffff', tag: 'സെവൻസിന്റെ നാട്'},
  {id: 'kkd', en: 'Kozhikode', ml: 'കോഴിക്കോട്', short: 'KKD', c1: '#d81b60', c2: '#fff3e0', tag: 'ഹലുവയുടെ നഗരം'},
  {id: 'wyd', en: 'Wayanad', ml: 'വയനാട്', short: 'WYD', c1: '#4e342e', c2: '#c5e1a5', tag: 'കാപ്പിയുടെ നാട്'},
  {id: 'knr', en: 'Kannur', ml: 'കണ്ണൂർ', short: 'KNR', c1: '#e53935', c2: '#ffca28', tag: 'തെയ്യങ്ങളുടെ നാട്'},
  {id: 'ksd', en: 'Kasaragod', ml: 'കാസർഗോഡ്', short: 'KSD', c1: '#283593', c2: '#80deea', tag: 'സപ്തഭാഷാ സംഗമഭൂമി'},
];
export const byId = Object.fromEntries(DISTRICTS.map(d => [d.id, d]));

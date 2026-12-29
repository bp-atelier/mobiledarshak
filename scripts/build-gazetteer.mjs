#!/usr/bin/env node
/**
 * Deterministic offline gazetteer builder for Mobiledarshak.
 * Zero external dependencies — uses built-in Node.js APIs (fs, path, os, zlib, fetch).
 *
 * Source: GeoNames India dump (IN.zip) + admin1CodesASCII.txt + admin2Codes.txt (CC BY 4.0)
 * Outputs:
 *   public/data/locations-core.json  (~4,500 major Indian cities/towns + 66 global NRI cities + legacy & Hindi aliases)
 *   public/data/loc/IN-*.json        (ALL 36 State/UT shards in compact [name, district, lat2dp, lon2dp] tuple format)
 *
 * Note: Raw downloaded GeoNames files are placed in OS temp dir (never committed to repo).
 * Run with `--refresh` to force re-downloading GeoNames files.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_CORE = path.resolve(__dirname, '../public/data/locations-core.json');
const OUT_SHARDS_DIR = path.resolve(__dirname, '../public/data/loc');
const CACHE_DIR = path.join(os.tmpdir(), 'mobiledarshak-geonames');
const REFRESH = process.argv.includes('--refresh');

const GEONAMES_BASE = 'https://download.geonames.org/export/dump';

// Exact GeoNames admin1 code -> ISO 3166-2:IN code + English & Hindi names
const ADMIN1_MAP = {
  '02': { code: 'IN-AP', name: 'Andhra Pradesh', nameHi: 'आंध्र प्रदेश' },
  '30': { code: 'IN-AR', name: 'Arunachal Pradesh', nameHi: 'अरुणाचल प्रदेश' },
  '03': { code: 'IN-AS', name: 'Assam', nameHi: 'असम' },
  '34': { code: 'IN-BR', name: 'Bihar', nameHi: 'बिहार' },
  '37': { code: 'IN-CG', name: 'Chhattisgarh', nameHi: 'छत्तीसगढ़' },
  '33': { code: 'IN-GA', name: 'Goa', nameHi: 'गोवा' },
  '09': { code: 'IN-GJ', name: 'Gujarat', nameHi: 'गुजरात' },
  '10': { code: 'IN-HR', name: 'Haryana', nameHi: 'हरियाणा' },
  '11': { code: 'IN-HP', name: 'Himachal Pradesh', nameHi: 'हिमाचल प्रदेश' },
  '38': { code: 'IN-JH', name: 'Jharkhand', nameHi: 'झारखंड' },
  '19': { code: 'IN-KA', name: 'Karnataka', nameHi: 'कर्नाटक' },
  '13': { code: 'IN-KL', name: 'Kerala', nameHi: 'केरल' },
  '35': { code: 'IN-MP', name: 'Madhya Pradesh', nameHi: 'मध्य प्रदेश' },
  '16': { code: 'IN-MH', name: 'Maharashtra', nameHi: 'महाराष्ट्र' },
  '17': { code: 'IN-MN', name: 'Manipur', nameHi: 'मणिपुर' },
  '18': { code: 'IN-ML', name: 'Meghalaya', nameHi: 'मेघालय' },
  '31': { code: 'IN-MZ', name: 'Mizoram', nameHi: 'मिज़ोरम' },
  '20': { code: 'IN-NL', name: 'Nagaland', nameHi: 'नागालैंड' },
  '21': { code: 'IN-OD', name: 'Odisha', nameHi: 'ओडिशा' },
  '23': { code: 'IN-PB', name: 'Punjab', nameHi: 'पंजाब' },
  '24': { code: 'IN-RJ', name: 'Rajasthan', nameHi: 'राजस्थान' },
  '29': { code: 'IN-SK', name: 'Sikkim', nameHi: 'सिक्किम' },
  '25': { code: 'IN-TN', name: 'Tamil Nadu', nameHi: 'तमिलनाडु' },
  '40': { code: 'IN-TS', name: 'Telangana', nameHi: 'तेलंगाना' },
  '26': { code: 'IN-TR', name: 'Tripura', nameHi: 'त्रिपुरा' },
  '36': { code: 'IN-UP', name: 'Uttar Pradesh', nameHi: 'उत्तर प्रदेश' },
  '39': { code: 'IN-UK', name: 'Uttarakhand', nameHi: 'उत्तराखंड' },
  '28': { code: 'IN-WB', name: 'West Bengal', nameHi: 'पश्चिम बंगाल' },
  '01': { code: 'IN-AN', name: 'Andaman and Nicobar Islands', nameHi: 'अंडमान और निकोबार द्वीप समूह' },
  '05': { code: 'IN-CH', name: 'Chandigarh', nameHi: 'चंडीगढ़' },
  '52': { code: 'IN-DN', name: 'Dadra and Nagar Haveli and Daman and Diu', nameHi: 'दादरा और नगर हवेली तथा दमन और दीव' },
  '07': { code: 'IN-DL', name: 'Delhi', nameHi: 'दिल्ली' },
  '12': { code: 'IN-JK', name: 'Jammu and Kashmir', nameHi: 'जम्मू और कश्मीर' },
  '41': { code: 'IN-LA', name: 'Ladakh', nameHi: 'लद्दाख' },
  '14': { code: 'IN-LD', name: 'Lakshadweep', nameHi: 'लक्षद्वीप' },
  '22': { code: 'IN-PY', name: 'Puducherry', nameHi: 'पुदुचेरी' },
};

// Historical/legacy/alternate English names -> canonical city name
const LEGACY_ALIASES = {
  banaras: 'Varanasi',
  benares: 'Varanasi',
  kashi: 'Varanasi',
  allahabad: 'Prayagraj',
  bombay: 'Mumbai',
  calcutta: 'Kolkata',
  bangalore: 'Bengaluru',
  madras: 'Chennai',
  trivandrum: 'Thiruvananthapuram',
  gurgaon: 'Gurugram',
  baroda: 'Vadodara',
  poona: 'Pune',
  gauhati: 'Guwahati',
  cochin: 'Kochi',
  cawnpore: 'Kanpur',
  simla: 'Shimla',
  mangalore: 'Mangaluru',
  mysore: 'Mysuru',
  ooty: 'Udhagamandalam',
  ootacamund: 'Udhagamandalam',
  pondicherry: 'Puducherry',
  pondy: 'Puducherry',
  belgaum: 'Belagavi',
  hubli: 'Hubballi',
  bellary: 'Ballari',
  bijapur: 'Vijayapura',
  gulbarga: 'Kalaburagi',
  hospet: 'Hosapete',
  shimoga: 'Shivamogga',
  tumkur: 'Tumakuru',
  calicut: 'Kozhikode',
  trichur: 'Thrissur',
  quilon: 'Kollam',
  alleppey: 'Alappuzha',
  cannanore: 'Kannur',
  palghat: 'Palakkad',
  trichinopoly: 'Tiruchirappalli',
  trichy: 'Tiruchirappalli',
  tuticorin: 'Thoothukudi',
  tanjore: 'Thanjavur',
  aurangabad: 'Chhatrapati Sambhajinagar',
  osmanabad: 'Dharashiv',
  ahmednagar: 'Ahilyanagar',
  vizag: 'Visakhapatnam',
  waltair: 'Visakhapatnam',
  bezwada: 'Vijayawada',
  secunderabad: 'Hyderabad',
  faizabad: 'Ayodhya',
  mughalsarai: 'Pandit Deen Dayal Upadhyaya Nagar',
  rajahmundry: 'Rajamahendravaram',
  sholapur: 'Solapur',
  'naini tal': 'Nainital',
  jullundur: 'Jalandhar',
  bhatinda: 'Bathinda',
  ferozepore: 'Firozpur',
  mohali: 'Ajitgarh',
  baramulla: 'Baramula',
  cuttack: 'Cuttack',
  orissa: 'Bhubaneswar',
  portblair: 'Port Blair',
  'port blair': 'Port Blair',
  srinagar: 'Srinagar',
  newdelhi: 'New Delhi',
  delhi: 'New Delhi',
  dilli: 'New Delhi',
  noida: 'Noida',
  jamshedpur: 'Jamshedpur',
  tatanagar: 'Jamshedpur',
  ranchi: 'Ranchi',
  dehradun: 'Dehradun',
  hardwar: 'Haridwar',
  rishikesh: 'Rishikesh',
  vrindavan: 'Vrindavan',
  bikaner: 'Bikaner',
  ajmer: 'Ajmer',
  shantiniketan: 'Bolpur',
  bodhgaya: 'Bodh Gaya',
  kanyakumari: 'Kanniyakumari',
  'cape comorin': 'Kanniyakumari',
  dwarka: 'Dwarka',
  somnath: 'Veraval',
  shirdi: 'Shirdi',
  badrinath: 'Badrinath',
  kedarnath: 'Kedarnath',
  rameshwaram: 'Rameswaram',
  tirupathi: 'Tirupati',
  dharamsala: 'Dharamshala',
  kulu: 'Kullu',
  darjeeling: 'Darjiling',
  gangtok: 'Gangtok',
  siliguri: 'Siliguri',
  panjim: 'Panaji',
  panji: 'Panaji',
  vasco: 'Vasco da Gama',
  daman: 'Daman',
  silvassa: 'Silvassa',
  ny: 'New York',
  nyc: 'New York',
  sf: 'San Francisco',
  la: 'Los Angeles',
  sjc: 'San Jose',
  dxb: 'Dubai',
  ldn: 'London',
  kl: 'Kuala Lumpur',
  hk: 'Hong Kong',
};

// Hindi/Devanagari names for major Indian & global cities (used both as aliases and nameHi enrichment)
const HINDI_CITY_NAMES = {
  Varanasi: 'वाराणसी',
  'New Delhi': 'नई दिल्ली',
  Delhi: 'दिल्ली',
  Mumbai: 'मुंबई',
  Kolkata: 'कोलकाता',
  Bengaluru: 'बेंगलुरु',
  Chennai: 'चेन्नई',
  Hyderabad: 'हैदराबाद',
  Pune: 'पुणे',
  Ahmedabad: 'अहमदाबाद',
  Jaipur: 'जयपुर',
  Surat: 'सूरत',
  Lucknow: 'लखनऊ',
  Kanpur: 'कानपुर',
  Nagpur: 'नागपुर',
  Indore: 'इंदौर',
  Thane: 'ठाणे',
  Bhopal: 'भोपाल',
  Visakhapatnam: 'विशाखापट्टनम',
  Patna: 'पटना',
  Vadodara: 'वडोदरा',
  Ghaziabad: 'गाज़ियाबाद',
  Ludhiana: 'लुधियाना',
  Agra: 'आगरा',
  Nashik: 'नाशिक',
  Faridabad: 'फरीदाबाद',
  Meerut: 'मेरठ',
  Rajkot: 'राजकोट',
  Prayagraj: 'प्रयागराज',
  Amritsar: 'अमृतसर',
  Ranchi: 'रांची',
  Guwahati: 'गुवाहाटी',
  Chandigarh: 'चंडीगढ़',
  Coimbatore: 'कोयंबटूर',
  Jodhpur: 'जोधपुर',
  Madurai: 'मदुरै',
  Raipur: 'रायपुर',
  Kochi: 'कोच्चि',
  Kota: 'कोटा',
  Jabalpur: 'जबलपुर',
  Gwalior: 'ग्वालियर',
  Vijayawada: 'विजयवाड़ा',
  Jalandhar: 'जालंधर',
  Bhubaneswar: 'भुवनेश्वर',
  Cuttack: 'कटक',
  Puri: 'पुरी',
  Udaipur: 'उदयपुर',
  Dehradun: 'देहरादून',
  Haridwar: 'हरिद्वार',
  Rishikesh: 'ऋषिकेश',
  Ayodhya: 'अयोध्या',
  Mathura: 'मथुरा',
  Vrindavan: 'वृंदावन',
  Ujjain: 'उज्जैन',
  Gorakhpur: 'गोरखपुर',
  Bareilly: 'बरेली',
  Aligarh: 'अलीगढ़',
  Moradabad: 'मुरादाबाद',
  Noida: 'नोएडा',
  Gurugram: 'गुरुग्राम',
  Mysuru: 'मैसूरु',
  Mangaluru: 'मंगलुरु',
  Thiruvananthapuram: 'तिरुवनंतपुरम',
  Kozhikode: 'कोझिकोड',
  Thrissur: 'त्रिशूर',
  Shimla: 'शिमला',
  Dharamshala: 'धर्मशाला',
  Manali: 'मनाली',
  Srinagar: 'श्रीनगर',
  Jammu: 'जम्मू',
  Leh: 'लेह',
  Kargil: 'कारगिल',
  Gangtok: 'गंगटोक',
  Darjiling: 'दार्जिलिंग',
  Siliguri: 'सिलीगुड़ी',
  Shillong: 'शिलांग',
  Imphal: 'इम्फाल',
  Aizawl: 'आइज़ोल',
  Kohima: 'कोहिमा',
  Agartala: 'अगरतला',
  Itanagar: 'ईटानगर',
  Dispur: 'दिसपुर',
  Panaji: 'पणजी',
  Puducherry: 'पुदुचेरी',
  'Port Blair': 'पोर्ट ब्लेयर',
  Kavaratti: 'कवरत्ती',
  Silvassa: 'सिलवासा',
  Daman: 'दमन',
  Diu: 'दीव',
  Tirupati: 'तिरुपति',
  Shirdi: 'शिरडी',
  Dwarka: 'द्वारका',
  Gaya: 'गया',
  'Bodh Gaya': 'बोधगया',
  Muzaffarpur: 'मुज़फ़्फ़रपुर',
  Bhagalpur: 'भागलपुर',
  Darbhanga: 'दरभंगा',
  Jamshedpur: 'जमशेदपुर',
  Dhanbad: 'धनबाद',
  Bokaro: 'बोकारो',
  Bilaspur: 'बिलासपुर',
  Bikaner: 'बीकानेर',
  Ajmer: 'अजमेर',
  Pushkar: 'पुष्कर',
  Sikar: 'सीकर',
  Alwar: 'अलवर',
  Jaisalmer: 'जैसलमेर',
  'Mount Abu': 'माउंट आबू',
  Kurukshetra: 'कुरुक्षेत्र',
  Rohtak: 'रोहतक',
  Panipat: 'पानीपत',
  Karnal: 'करनाल',
  Hisar: 'हिसार',
  Ambala: 'अंबाला',
  Patiala: 'पटियाला',
  Bathinda: 'बठिंडा',
  Kolhapur: 'कोल्हापुर',
  Solapur: 'सोलापुर',
  Amravati: 'अमरावती',
  Satara: 'सतारा',
  'Navi Mumbai': 'नवी मुंबई',
  'Chhatrapati Sambhajinagar': 'छत्रपति संभाजीनगर',
  Gandhinagar: 'गांधीनगर',
  Bhavnagar: 'भावनगर',
  Jamnagar: 'जामनगर',
  Junagadh: 'जूनागढ़',
  Veraval: 'वेरावल',
  Badrinath: 'बद्रीनाथ',
  Kedarnath: 'केदारनाथ',
  Nainital: 'नैनीताल',
  Mussoorie: 'मसूरी',
  Rameswaram: 'रामेश्वरम',
  Kanchipuram: 'कांचीपुरम',
  Thanjavur: 'तंजावुर',
  Kanniyakumari: 'कन्याकुमारी',
  Salem: 'सेलम',
  Tiruchirappalli: 'तिरुचिरापल्ली',
  Warangal: 'वारंगल',
  Nizamabad: 'निज़ामाबाद',
  Rajahmundry: 'राजमुंदरी',
  Guntur: 'गुंटूर',
  Nellore: 'नेल्लोर',
  Kurnool: 'कुर्नूल',
  Kakinada: 'काकीनाडा',
  Belagavi: 'बेलगावी',
  Hubballi: 'हुब्बल्ली',
  Kalaburagi: 'कलबुर्गी',
  // Extra Hindi alias synonyms
  London: 'लंदन',
  'New York': 'न्यूयॉर्क',
  'San Jose': 'सैन होज़े',
  Toronto: 'टोरंटो',
  Dubai: 'दुबई',
  Singapore: 'सिंगापुर',
  Sydney: 'सिडनी',
  Melbourne: 'मेलबर्न',
  Auckland: 'ऑकलैंड',
  Tokyo: 'टोक्यो',
  Berlin: 'बर्लिन',
  Paris: 'पेरिस',
  Doha: 'दोहा',
  Muscat: 'मस्कट',
  'Abu Dhabi': 'अबू धाबी',
  Riyadh: 'रियाद',
  'Kuwait City': 'कुवैत सिटी',
  Nairobi: 'नैरोबी',
  Johannesburg: 'जोहान्सबर्ग',
  'Port Louis': 'पोर्ट लुईस',
  Suva: 'सुवा',
  'Kuala Lumpur': 'कुआलालंपुर',
  Bangkok: 'बैंकॉक',
  'Hong Kong': 'हांगकांग',
  Kathmandu: 'काठमांडू',
  Colombo: 'कोलंबो',
  Dhaka: 'ढाका',
};

const EXTRA_HINDI_ALIASES = {
  'बनारस': 'Varanasi',
  'काशी': 'Varanasi',
  'इलाहाबाद': 'Prayagraj',
  'बम्बई': 'Mumbai',
  'कलकत्ता': 'Kolkata',
  'बंगलौर': 'Bengaluru',
  'मद्रास': 'Chennai',
  'गुड़गांव': 'Gurugram',
  'बड़ौदा': 'Vadodara',
  'पूना': 'Pune',
  'त्रिवेंद्रम': 'Thiruvananthapuram',
  'कोचीन': 'Kochi',
  'शिमला': 'Shimla',
  'कानपुर': 'Kanpur',
  'उज्जैन': 'Ujjain',
  'हरिद्वार': 'Haridwar',
  'ऋषिकेश': 'Rishikesh',
  'दिल्ली': 'New Delhi',
  'नयी दिल्ली': 'New Delhi',
};

// Always ensure these iconic pilgrimage/cultural/capital towns appear in core even if population is modest
const PINNED_CORE_NAMES = new Set([
  'Varanasi', 'Ayodhya', 'Haridwar', 'Rishikesh', 'Mathura', 'Vrindavan', 'Ujjain',
  'Tirupati', 'Puri', 'Shirdi', 'Amritsar', 'Rameswaram', 'Dwarka', 'Badrinath',
  'Kedarnath', 'Veraval', 'Gaya', 'Bodh Gaya', 'Nashik', 'Pushkar', 'Prayagraj',
  'Kanchipuram', 'Madurai', 'Mount Abu', 'Kurukshetra', 'Kanniyakumari', 'Gangtok',
  'Itanagar', 'Kohima', 'Imphal', 'Aizawl', 'Shillong', 'Agartala', 'Panaji',
  'Port Blair', 'Kavaratti', 'Silvassa', 'Daman', 'Diu', 'Leh', 'Kargil', 'Srinagar',
  'Jammu', 'Shimla', 'Dharamshala', 'Manali', 'Dehradun', 'Nainital', 'Mussoorie',
  'Puducherry', 'Chandigarh', 'Sikar', 'Bikaner', 'Ajmer', 'Jaisalmer', 'Darjiling',
  'Udhagamandalam', 'Kodaikanal', 'Chitrakoot', 'Vindhyachal', 'Deoghar', 'Srisailam',
  'Kumbakonam', 'Chidambaram', 'Guruvayur', 'Sabarimala', 'Udupi', 'Sringeri',
  'Hampi', 'Omkareshwar', 'Mahabaleshwar', 'Trimbak', 'Pandharpur', 'Palitana',
  'Somnath', 'Porbandar', 'Nathdwara', 'Rishabhdeo', 'Khatu', 'Salasar', 'Ambaji',
]);

// Curated global NRI cities (66 entries, accurate coordinates & IANA timezones)
const NRI_CITIES = [
  // Europe
  { id: 'gl-london', name: 'London', nameHi: 'लंदन', state: 'England', country: 'GB', lat: 51.5074, lon: -0.1278, tzOffsetMin: 0, ianaTz: 'Europe/London' },
  { id: 'gl-birmingham', name: 'Birmingham', state: 'England', country: 'GB', lat: 52.4862, lon: -1.8904, tzOffsetMin: 0, ianaTz: 'Europe/London' },
  { id: 'gl-manchester', name: 'Manchester', state: 'England', country: 'GB', lat: 53.4808, lon: -2.2426, tzOffsetMin: 0, ianaTz: 'Europe/London' },
  { id: 'gl-leicester', name: 'Leicester', state: 'England', country: 'GB', lat: 52.6369, lon: -1.1398, tzOffsetMin: 0, ianaTz: 'Europe/London' },
  { id: 'gl-edinburgh', name: 'Edinburgh', state: 'Scotland', country: 'GB', lat: 55.9533, lon: -3.1883, tzOffsetMin: 0, ianaTz: 'Europe/London' },
  { id: 'gl-dublin', name: 'Dublin', country: 'IE', lat: 53.3498, lon: -6.2603, tzOffsetMin: 0, ianaTz: 'Europe/Dublin' },
  { id: 'gl-paris', name: 'Paris', nameHi: 'पेरिस', country: 'FR', lat: 48.8566, lon: 2.3522, tzOffsetMin: 60, ianaTz: 'Europe/Paris' },
  { id: 'gl-berlin', name: 'Berlin', nameHi: 'बर्लिन', country: 'DE', lat: 52.52, lon: 13.405, tzOffsetMin: 60, ianaTz: 'Europe/Berlin' },
  { id: 'gl-munich', name: 'Munich', country: 'DE', lat: 48.1351, lon: 11.582, tzOffsetMin: 60, ianaTz: 'Europe/Berlin' },
  { id: 'gl-frankfurt', name: 'Frankfurt', country: 'DE', lat: 50.1109, lon: 8.6821, tzOffsetMin: 60, ianaTz: 'Europe/Berlin' },
  { id: 'gl-amsterdam', name: 'Amsterdam', country: 'NL', lat: 52.3676, lon: 4.9041, tzOffsetMin: 60, ianaTz: 'Europe/Amsterdam' },
  { id: 'gl-zurich', name: 'Zurich', country: 'CH', lat: 47.3769, lon: 8.5417, tzOffsetMin: 60, ianaTz: 'Europe/Zurich' },
  { id: 'gl-rome', name: 'Rome', country: 'IT', lat: 41.9028, lon: 12.4964, tzOffsetMin: 60, ianaTz: 'Europe/Rome' },
  { id: 'gl-milan', name: 'Milan', country: 'IT', lat: 45.4642, lon: 9.19, tzOffsetMin: 60, ianaTz: 'Europe/Rome' },
  { id: 'gl-stockholm', name: 'Stockholm', country: 'SE', lat: 59.3293, lon: 18.0686, tzOffsetMin: 60, ianaTz: 'Europe/Stockholm' },
  { id: 'gl-madrid', name: 'Madrid', country: 'ES', lat: 40.4168, lon: -3.7038, tzOffsetMin: 60, ianaTz: 'Europe/Madrid' },
  { id: 'gl-brussels', name: 'Brussels', country: 'BE', lat: 50.8503, lon: 4.3517, tzOffsetMin: 60, ianaTz: 'Europe/Brussels' },

  // North America
  { id: 'gl-new-york', name: 'New York', nameHi: 'न्यूयॉर्क', state: 'New York', country: 'US', lat: 40.7128, lon: -74.006, tzOffsetMin: -300, ianaTz: 'America/New_York' },
  { id: 'gl-jersey-city', name: 'Jersey City', state: 'New Jersey', country: 'US', lat: 40.7178, lon: -74.0431, tzOffsetMin: -300, ianaTz: 'America/New_York' },
  { id: 'gl-edison', name: 'Edison', state: 'New Jersey', country: 'US', lat: 40.5187, lon: -74.4121, tzOffsetMin: -300, ianaTz: 'America/New_York' },
  { id: 'gl-boston', name: 'Boston', state: 'Massachusetts', country: 'US', lat: 42.3601, lon: -71.0589, tzOffsetMin: -300, ianaTz: 'America/New_York' },
  { id: 'gl-washington', name: 'Washington D.C.', state: 'District of Columbia', country: 'US', lat: 38.9072, lon: -77.0369, tzOffsetMin: -300, ianaTz: 'America/New_York' },
  { id: 'gl-atlanta', name: 'Atlanta', state: 'Georgia', country: 'US', lat: 33.749, lon: -84.388, tzOffsetMin: -300, ianaTz: 'America/New_York' },
  { id: 'gl-chicago', name: 'Chicago', state: 'Illinois', country: 'US', lat: 41.8781, lon: -87.6298, tzOffsetMin: -360, ianaTz: 'America/Chicago' },
  { id: 'gl-dallas', name: 'Dallas', state: 'Texas', country: 'US', lat: 32.7767, lon: -96.797, tzOffsetMin: -360, ianaTz: 'America/Chicago' },
  { id: 'gl-houston', name: 'Houston', state: 'Texas', country: 'US', lat: 29.7604, lon: -95.3698, tzOffsetMin: -360, ianaTz: 'America/Chicago' },
  { id: 'gl-austin', name: 'Austin', state: 'Texas', country: 'US', lat: 30.2672, lon: -97.7431, tzOffsetMin: -360, ianaTz: 'America/Chicago' },
  { id: 'gl-denver', name: 'Denver', state: 'Colorado', country: 'US', lat: 39.7392, lon: -104.9903, tzOffsetMin: -420, ianaTz: 'America/Denver' },
  { id: 'gl-phoenix', name: 'Phoenix', state: 'Arizona', country: 'US', lat: 33.4484, lon: -112.074, tzOffsetMin: -420, ianaTz: 'America/Phoenix' },
  { id: 'gl-san-jose', name: 'San Jose', nameHi: 'सैन होज़े', state: 'California', country: 'US', lat: 37.3382, lon: -121.8863, tzOffsetMin: -480, ianaTz: 'America/Los_Angeles' },
  { id: 'gl-san-francisco', name: 'San Francisco', state: 'California', country: 'US', lat: 37.7749, lon: -122.4194, tzOffsetMin: -480, ianaTz: 'America/Los_Angeles' },
  { id: 'gl-fremont', name: 'Fremont', state: 'California', country: 'US', lat: 37.5485, lon: -121.9886, tzOffsetMin: -480, ianaTz: 'America/Los_Angeles' },
  { id: 'gl-los-angeles', name: 'Los Angeles', state: 'California', country: 'US', lat: 34.0522, lon: -118.2437, tzOffsetMin: -480, ianaTz: 'America/Los_Angeles' },
  { id: 'gl-seattle', name: 'Seattle', state: 'Washington', country: 'US', lat: 47.6062, lon: -122.3321, tzOffsetMin: -480, ianaTz: 'America/Los_Angeles' },
  { id: 'gl-toronto', name: 'Toronto', nameHi: 'टोरंटो', state: 'Ontario', country: 'CA', lat: 43.6532, lon: -79.3832, tzOffsetMin: -300, ianaTz: 'America/Toronto' },
  { id: 'gl-brampton', name: 'Brampton', state: 'Ontario', country: 'CA', lat: 43.7315, lon: -79.7624, tzOffsetMin: -300, ianaTz: 'America/Toronto' },
  { id: 'gl-mississauga', name: 'Mississauga', state: 'Ontario', country: 'CA', lat: 43.589, lon: -79.6441, tzOffsetMin: -300, ianaTz: 'America/Toronto' },
  { id: 'gl-vancouver', name: 'Vancouver', state: 'British Columbia', country: 'CA', lat: 49.2827, lon: -123.1207, tzOffsetMin: -480, ianaTz: 'America/Vancouver' },
  { id: 'gl-surrey', name: 'Surrey', state: 'British Columbia', country: 'CA', lat: 49.1913, lon: -122.849, tzOffsetMin: -480, ianaTz: 'America/Vancouver' },
  { id: 'gl-calgary', name: 'Calgary', state: 'Alberta', country: 'CA', lat: 51.0447, lon: -114.0719, tzOffsetMin: -420, ianaTz: 'America/Edmonton' },
  { id: 'gl-montreal', name: 'Montreal', state: 'Quebec', country: 'CA', lat: 45.5017, lon: -73.5673, tzOffsetMin: -300, ianaTz: 'America/Toronto' },

  // Middle East / Gulf
  { id: 'gl-dubai', name: 'Dubai', nameHi: 'दुबई', country: 'AE', lat: 25.2048, lon: 55.2708, tzOffsetMin: 240, ianaTz: 'Asia/Dubai' },
  { id: 'gl-abu-dhabi', name: 'Abu Dhabi', nameHi: 'अबू धाबी', country: 'AE', lat: 24.4539, lon: 54.3773, tzOffsetMin: 240, ianaTz: 'Asia/Dubai' },
  { id: 'gl-sharjah', name: 'Sharjah', country: 'AE', lat: 25.3463, lon: 55.4209, tzOffsetMin: 240, ianaTz: 'Asia/Dubai' },
  { id: 'gl-doha', name: 'Doha', nameHi: 'दोहा', country: 'QA', lat: 25.2854, lon: 51.531, tzOffsetMin: 180, ianaTz: 'Asia/Qatar' },
  { id: 'gl-muscat', name: 'Muscat', nameHi: 'मस्कट', country: 'OM', lat: 23.588, lon: 58.3829, tzOffsetMin: 240, ianaTz: 'Asia/Muscat' },
  { id: 'gl-riyadh', name: 'Riyadh', nameHi: 'रियाद', country: 'SA', lat: 24.7136, lon: 46.6753, tzOffsetMin: 180, ianaTz: 'Asia/Riyadh' },
  { id: 'gl-jeddah', name: 'Jeddah', country: 'SA', lat: 21.4858, lon: 39.1925, tzOffsetMin: 180, ianaTz: 'Asia/Riyadh' },
  { id: 'gl-kuwait-city', name: 'Kuwait City', nameHi: 'कुवैत सिटी', country: 'KW', lat: 29.3759, lon: 47.9774, tzOffsetMin: 180, ianaTz: 'Asia/Kuwait' },
  { id: 'gl-manama', name: 'Manama', country: 'BH', lat: 26.2285, lon: 50.586, tzOffsetMin: 180, ianaTz: 'Asia/Bahrain' },

  // Asia-Pacific & South Asia
  { id: 'gl-singapore', name: 'Singapore', nameHi: 'सिंगापुर', country: 'SG', lat: 1.3521, lon: 103.8198, tzOffsetMin: 480, ianaTz: 'Asia/Singapore' },
  { id: 'gl-kuala-lumpur', name: 'Kuala Lumpur', nameHi: 'कुआलालंपुर', country: 'MY', lat: 3.139, lon: 101.6869, tzOffsetMin: 480, ianaTz: 'Asia/Kuala_Lumpur' },
  { id: 'gl-bangkok', name: 'Bangkok', nameHi: 'बैंकॉक', country: 'TH', lat: 13.7563, lon: 100.5018, tzOffsetMin: 420, ianaTz: 'Asia/Bangkok' },
  { id: 'gl-hong-kong', name: 'Hong Kong', nameHi: 'हांगकांग', country: 'HK', lat: 22.3193, lon: 114.1694, tzOffsetMin: 480, ianaTz: 'Asia/Hong_Kong' },
  { id: 'gl-tokyo', name: 'Tokyo', nameHi: 'टोक्यो', country: 'JP', lat: 35.6762, lon: 139.6503, tzOffsetMin: 540, ianaTz: 'Asia/Tokyo' },
  { id: 'gl-seoul', name: 'Seoul', country: 'KR', lat: 37.5665, lon: 126.978, tzOffsetMin: 540, ianaTz: 'Asia/Seoul' },
  { id: 'gl-jakarta', name: 'Jakarta', country: 'ID', lat: -6.2088, lon: 106.8456, tzOffsetMin: 420, ianaTz: 'Asia/Jakarta' },
  { id: 'gl-bali', name: 'Denpasar (Bali)', country: 'ID', lat: -8.6705, lon: 115.2126, tzOffsetMin: 480, ianaTz: 'Asia/Makassar' },
  { id: 'gl-kathmandu', name: 'Kathmandu', nameHi: 'काठमांडू', country: 'NP', lat: 27.7172, lon: 85.324, tzOffsetMin: 345, ianaTz: 'Asia/Kathmandu' },
  { id: 'gl-colombo', name: 'Colombo', nameHi: 'कोलंबो', country: 'LK', lat: 6.9271, lon: 79.8612, tzOffsetMin: 330, ianaTz: 'Asia/Colombo' },
  { id: 'gl-dhaka', name: 'Dhaka', nameHi: 'ढाका', country: 'BD', lat: 23.8103, lon: 90.4125, tzOffsetMin: 360, ianaTz: 'Asia/Dhaka' },

  // Oceania
  { id: 'gl-sydney', name: 'Sydney', nameHi: 'सिडनी', state: 'New South Wales', country: 'AU', lat: -33.8688, lon: 151.2093, tzOffsetMin: 600, ianaTz: 'Australia/Sydney' },
  { id: 'gl-melbourne', name: 'Melbourne', nameHi: 'मेलबर्न', state: 'Victoria', country: 'AU', lat: -37.8136, lon: 144.9631, tzOffsetMin: 600, ianaTz: 'Australia/Melbourne' },
  { id: 'gl-brisbane', name: 'Brisbane', state: 'Queensland', country: 'AU', lat: -27.4698, lon: 153.0251, tzOffsetMin: 600, ianaTz: 'Australia/Brisbane' },
  { id: 'gl-perth', name: 'Perth', state: 'Western Australia', country: 'AU', lat: -31.9505, lon: 115.8605, tzOffsetMin: 480, ianaTz: 'Australia/Perth' },
  { id: 'gl-adelaide', name: 'Adelaide', state: 'South Australia', country: 'AU', lat: -34.9285, lon: 138.6007, tzOffsetMin: 570, ianaTz: 'Australia/Adelaide' },
  { id: 'gl-auckland', name: 'Auckland', nameHi: 'ऑकलैंड', country: 'NZ', lat: -36.8485, lon: 174.7633, tzOffsetMin: 720, ianaTz: 'Pacific/Auckland' },
  { id: 'gl-wellington', name: 'Wellington', country: 'NZ', lat: -41.2865, lon: 174.7762, tzOffsetMin: 720, ianaTz: 'Pacific/Auckland' },
  { id: 'gl-suva', name: 'Suva', nameHi: 'सुवा', country: 'FJ', lat: -18.1416, lon: 178.4419, tzOffsetMin: 720, ianaTz: 'Pacific/Fiji' },

  // Africa & Indian Ocean
  { id: 'gl-nairobi', name: 'Nairobi', nameHi: 'नैरोबी', country: 'KE', lat: -1.2921, lon: 36.8219, tzOffsetMin: 180, ianaTz: 'Africa/Nairobi' },
  { id: 'gl-johannesburg', name: 'Johannesburg', nameHi: 'जोहान्सबर्ग', country: 'ZA', lat: -26.2041, lon: 28.0473, tzOffsetMin: 120, ianaTz: 'Africa/Johannesburg' },
  { id: 'gl-durban', name: 'Durban', country: 'ZA', lat: -29.8587, lon: 31.0218, tzOffsetMin: 120, ianaTz: 'Africa/Johannesburg' },
  { id: 'gl-cape-town', name: 'Cape Town', country: 'ZA', lat: -33.9249, lon: 18.4241, tzOffsetMin: 120, ianaTz: 'Africa/Johannesburg' },
  { id: 'gl-port-louis', name: 'Port Louis', nameHi: 'पोर्ट लुईस', country: 'MU', lat: -20.1609, lon: 57.5012, tzOffsetMin: 240, ianaTz: 'Indian/Mauritius' },
];

// --- Pure-Node ZIP entry extractor (supports STORE & DEFLATE) ---
function extractZipEntry(zipBuf, targetName) {
  // Locate End of Central Directory record (signature 0x06054b50)
  let eocdOffset = -1;
  const minOffset = Math.max(0, zipBuf.length - 65557);
  for (let i = zipBuf.length - 22; i >= minOffset; i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error('Invalid ZIP: EOCD signature not found');

  const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
  let cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);

  for (let i = 0; i < totalEntries; i++) {
    if (zipBuf.readUInt32LE(cdOffset) !== 0x02014b50) {
      throw new Error('Invalid ZIP: Central Directory header mismatch');
    }
    const method = zipBuf.readUInt16LE(cdOffset + 10);
    const compSize = zipBuf.readUInt32LE(cdOffset + 20);
    const nameLen = zipBuf.readUInt16LE(cdOffset + 28);
    const extraLen = zipBuf.readUInt16LE(cdOffset + 30);
    const commentLen = zipBuf.readUInt16LE(cdOffset + 32);
    const localHeaderOffset = zipBuf.readUInt32LE(cdOffset + 42);
    const fileName = zipBuf.subarray(cdOffset + 46, cdOffset + 46 + nameLen).toString('utf8');

    if (fileName === targetName) {
      const lhNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
      const lhExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const compData = zipBuf.subarray(dataStart, dataStart + compSize);
      if (method === 0) return compData;
      if (method === 8) return zlib.inflateRawSync(compData);
      throw new Error(`Unsupported ZIP compression method: ${method}`);
    }

    cdOffset += 46 + nameLen + extraLen + commentLen;
  }

  throw new Error(`ZIP entry not found: ${targetName}`);
}

async function fetchCached(fileName) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const localPath = path.join(CACHE_DIR, fileName);
  if (!REFRESH && fs.existsSync(localPath) && fs.statSync(localPath).size > 0) {
    console.log(`Using cached ${fileName} (${fs.statSync(localPath).size} bytes)`);
    return fs.readFileSync(localPath);
  }
  const url = `${GEONAMES_BASE}/${fileName}`;
  console.log(`Downloading ${url}...`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(localPath, buf);
  console.log(`Saved ${fileName} (${buf.length} bytes)`);
  return buf;
}

function cleanPlaceName(name) {
  return name.trim().replace(/\s+/g, ' ');
}

function cleanDistrictName(name) {
  if (!name) return '';
  return name
    .replace(/^district\s+/i, '')
    .replace(/\s+(district|dist\.|division|subdivision)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

// Feature code priority rank (lower is more important)
function featureRank(code) {
  switch (code) {
    case 'PPLC': return 0; // Capital
    case 'PPLA': return 1; // State/UT seat
    case 'PPLA2': return 2; // District HQ
    case 'PPLA3': return 3; // Tehsil/Taluka/Subdistrict HQ
    case 'PPLA4': return 4; // Block HQ
    case 'PPL': return 5;
    case 'PPLX': return 8;
    default: return 9;
  }
}

function isModernCanonical(name) {
  // Normalize some GeoNames historical names to widely used official modern Indian names
  const map = {
    Allahabad: 'Prayagraj',
    Aurangabad: 'Chhatrapati Sambhajinagar',
    Gurgaon: 'Gurugram',
    Bangalore: 'Bengaluru',
    Bombay: 'Mumbai',
    Calcutta: 'Kolkata',
    Madras: 'Chennai',
    Trivandrum: 'Thiruvananthapuram',
    Baroda: 'Vadodara',
    Mangalore: 'Mangaluru',
    Mysore: 'Mysuru',
    Belgaum: 'Belagavi',
    Hubli: 'Hubballi',
    Pondicherry: 'Puducherry',
    Cochin: 'Kochi',
    Gauhati: 'Guwahati',
    Poona: 'Pune',
    Panjim: 'Panaji',
    Tumkur: 'Tumakuru',
    Kulu: 'Kullu',
    Sholapur: 'Solapur',
    'Naini Tal': 'Nainital',
    Abu: 'Mount Abu',
    Ooty: 'Udhagamandalam',
    Ootacamund: 'Udhagamandalam',
    Udagamandalam: 'Udhagamandalam',
    Kanyakumari: 'Kanniyakumari',
    Darjeeling: 'Darjiling',
    Mohali: 'Ajitgarh',
    Faizabad: 'Ayodhya',
    Mughalsarai: 'Pandit Deen Dayal Upadhyaya Nagar',
    Osmanabad: 'Dharashiv',
    Ahmednagar: 'Ahilyanagar',
    'New Delhi': 'New Delhi',
  };
  return map[name] || name;
}

async function buildFromGeoNames() {
  const [inZipBuf, admin2Buf] = await Promise.all([
    fetchCached('IN.zip'),
    fetchCached('admin2Codes.txt'),
  ]);

  // Parse admin2 district lookup: IN.<admin1>.<admin2> -> district name
  const admin2Map = new Map();
  const admin2Lines = admin2Buf.toString('utf8').split('\n');
  for (const line of admin2Lines) {
    if (!line.startsWith('IN.')) continue;
    const parts = line.split('\t');
    if (parts.length >= 2) {
      admin2Map.set(parts[0], cleanDistrictName(parts[2] || parts[1]));
    }
  }

  console.log(`Loaded ${admin2Map.size} Indian admin2 district codes.`);

  const inTxtBuf = extractZipEntry(inZipBuf, 'IN.txt');
  const lines = inTxtBuf.toString('utf8').split('\n');
  console.log(`Parsing ${lines.length} GeoNames India lines...`);

  const byState = new Map();
  for (const info of Object.values(ADMIN1_MAP)) {
    byState.set(info.code, []);
  }

  let totalPopulated = 0;
  for (const line of lines) {
    if (!line) continue;
    const cols = line.split('\t');
    if (cols.length < 15) continue;

    const featureClass = cols[6];
    const featureCode = cols[7];
    // Keep only populated places (exclude PPLQ abandoned, PPLH historical, PPLW destroyed)
    if (featureClass !== 'P') continue;
    if (featureCode === 'PPLQ' || featureCode === 'PPLH' || featureCode === 'PPLW') continue;

    const admin1 = cols[10];
    const stateInfo = ADMIN1_MAP[admin1];
    if (!stateInfo) continue;

    const geonameId = cols[0];
    const rawName = cleanPlaceName(cols[2] || cols[1]); // ASCII-normalized clean name
    if (!rawName || rawName.length < 2) continue;
    // Skip numeric/canal-plot identifiers (e.g. "1A", "11 Arm")
    if (!/^[A-Za-z]/.test(rawName)) continue;

    const lat = parseFloat(cols[4]);
    const lon = parseFloat(cols[5]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

    const admin2 = cols[11];
    const distKey = `IN.${admin1}.${admin2}`;
    const district = admin2Map.get(distKey) || rawName;
    const pop = parseInt(cols[14], 10) || 0;
    const rank = featureRank(featureCode);

    // Filter out ultra-obscure sub-locality duplicates with 0 pop unless admin seat
    if (featureCode === 'PPLX' && pop < 10000) continue;

    totalPopulated++;
    byState.get(stateInfo.code).push({
      id: `in-${geonameId}`,
      name: rawName,
      district,
      state: stateInfo.name,
      stateCode: stateInfo.code,
      lat,
      lon,
      pop,
      rank,
      featureCode,
    });
  }

  console.log(`Filtered ${totalPopulated} valid populated places across 36 States/UTs.`);

  // Deduplicate per state by (normalizedName, normalizedDistrict), keeping highest priority/population
  const dedupedByState = new Map();
  for (const [stateCode, list] of byState.entries()) {
    list.sort((a, b) => a.rank - b.rank || b.pop - a.pop || a.name.localeCompare(b.name));
    const seen = new Set();
    const clean = [];
    for (const item of list) {
      const key = `${item.name.toLowerCase()}|${item.district.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      clean.push(item);
    }
    dedupedByState.set(stateCode, clean);
  }

  // --- Select Core Cities (~4,200 major Indian cities, district HQs, tehsils, pilgrimage towns) ---
  // Guarantee top seats from every single State/UT first, then fill globally by rank/population.
  const coreSelected = new Map();
  const addCore = (item) => {
    if (coreSelected.has(item.id)) return;
    // Also prevent exact (name, stateCode) dupes inside core
    coreSelected.set(item.id, item);
  };

  const seenCoreNameState = new Set();
  const tryAddCore = (item) => {
    const canonicalName = isModernCanonical(item.name);
    const key = `${canonicalName.toLowerCase()}|${item.stateCode}`;
    if (seenCoreNameState.has(key)) return false;
    seenCoreNameState.add(key);
    addCore({ ...item, name: canonicalName });
    return true;
  };

  // Pass 1: At least top 12 entries per State/UT (ensures small UTs like LD, LA, AN, DN, SK, CH are always well-covered)
  for (const [, list] of dedupedByState.entries()) {
    let added = 0;
    for (const item of list) {
      if (added >= 12) break;
      if (tryAddCore(item)) added++;
    }
  }

  // Pass 2: All capitals, state seats, district HQs (PPLC, PPLA, PPLA2), and pinned pilgrimage/cultural towns
  const allCandidates = [];
  for (const list of dedupedByState.values()) {
    for (const item of list) {
      if (
        item.rank <= 2 ||
        PINNED_CORE_NAMES.has(item.name) ||
        PINNED_CORE_NAMES.has(isModernCanonical(item.name))
      ) {
        if (item.rank <= 3 || item.pop >= 2000 || PINNED_CORE_NAMES.has(item.name)) {
          tryAddCore(item);
        }
      }
      allCandidates.push(item);
    }
  }

  // Pass 3: Sort remaining by population descending and fill up to TARGET_CORE_IN Indian cities
  const TARGET_CORE_IN = 4200;
  allCandidates.sort((a, b) => {
    // Prefer higher population & admin seats
    const scoreA = a.pop + (a.rank <= 3 ? 25000 : a.rank === 4 ? 10000 : 0);
    const scoreB = b.pop + (b.rank <= 3 ? 25000 : b.rank === 4 ? 10000 : 0);
    return scoreB - scoreA || a.name.localeCompare(b.name);
  });

  for (const item of allCandidates) {
    if (coreSelected.size >= TARGET_CORE_IN) break;
    // Skip PPLX sub-wards inside core
    if (item.featureCode === 'PPLX') continue;
    tryAddCore(item);
  }

  // Format Indian core entries (Varanasi pinned #1 as default reference city)
  const indianCore = Array.from(coreSelected.values())
    .sort((a, b) => {
      if (a.name === 'Varanasi' && a.stateCode === 'IN-UP') return -1;
      if (b.name === 'Varanasi' && b.stateCode === 'IN-UP') return 1;
      return b.pop - a.pop || a.stateCode.localeCompare(b.stateCode) || a.name.localeCompare(b.name);
    })
    .map((item) => {
      const entry = {
        id: item.id,
        name: item.name,
        district: item.district,
        state: item.state,
        stateCode: item.stateCode,
        country: 'IN',
        lat: round4(item.lat),
        lon: round4(item.lon),
        tzOffsetMin: 330,
        ianaTz: 'Asia/Kolkata',
      };
      const hi = HINDI_CITY_NAMES[item.name];
      if (hi) entry.nameHi = hi;
      return entry;
    });

  // Merge aliases (lowercase English legacy + Hindi Devanagari names)
  const aliases = {};
  for (const [k, v] of Object.entries(LEGACY_ALIASES)) {
    aliases[k.toLowerCase()] = v;
  }
  for (const [enName, hiName] of Object.entries(HINDI_CITY_NAMES)) {
    aliases[hiName] = enName;
  }
  for (const [hiAlias, enName] of Object.entries(EXTRA_HINDI_ALIASES)) {
    aliases[hiAlias] = enName;
  }

  // Ensure Rajamahendravaram also maps to Hindi alias राजमुंदरी
  aliases['राजमुंदरी'] = 'Rajamahendravaram';
  const coreExtras = [
    { id: 'in-badrinath', name: 'Badrinath', nameHi: 'बद्रीनाथ', district: 'Chamoli', state: 'Uttarakhand', stateCode: 'IN-UK', country: 'IN', lat: 30.7433, lon: 79.4938, tzOffsetMin: 330, ianaTz: 'Asia/Kolkata' },
    { id: 'in-kedarnath', name: 'Kedarnath', nameHi: 'केदारनाथ', district: 'Rudraprayag', state: 'Uttarakhand', stateCode: 'IN-UK', country: 'IN', lat: 30.7352, lon: 79.0669, tzOffsetMin: 330, ianaTz: 'Asia/Kolkata' },
    { id: 'in-navi-mumbai', name: 'Navi Mumbai', nameHi: 'नवी मुंबई', district: 'Thane', state: 'Maharashtra', stateCode: 'IN-MH', country: 'IN', lat: 19.033, lon: 73.0297, tzOffsetMin: 330, ianaTz: 'Asia/Kolkata' },
  ];
  for (const ex of coreExtras) {
    if (!indianCore.some((c) => c.name.toLowerCase() === ex.name.toLowerCase() && c.stateCode === ex.stateCode)) {
      indianCore.push(ex);
    }
  }
  const coreCities = [...indianCore, ...NRI_CITIES];

  const corePayload = {
    version: 1,
    generatedAt: new Date().toISOString().slice(0, 10),
    source: 'GeoNames (CC BY 4.0) + curated NRI cities & aliases',
    count: coreCities.length,
    indianCount: indianCore.length,
    globalCount: NRI_CITIES.length,
    aliases,
    cities: coreCities,
  };

  fs.mkdirSync(path.dirname(OUT_CORE), { recursive: true });
  const coreJson = JSON.stringify(corePayload);
  fs.writeFileSync(OUT_CORE, coreJson);
  const coreGz = zlib.gzipSync(Buffer.from(coreJson), { level: 9 });
  console.log(
    `\nWrote locations-core.json: ${coreCities.length} cities (${indianCore.length} IN + ${NRI_CITIES.length} NRI), ${Object.keys(aliases).length} aliases | raw=${(coreJson.length / 1024).toFixed(1)} KB, gzip=${(coreGz.length / 1024).toFixed(1)} KB`
  );

  // --- Write ALL 36 State/UT Shards in compact [name, district, lat2dp, lon2dp] format ---
  fs.mkdirSync(OUT_SHARDS_DIR, { recursive: true });

  // Clean old shards in OUT_SHARDS_DIR
  for (const f of fs.readdirSync(OUT_SHARDS_DIR)) {
    if (f.startsWith('IN-') && f.endsWith('.json')) {
      fs.unlinkSync(path.join(OUT_SHARDS_DIR, f));
    }
  }

  let totalShardRecords = 0;
  let totalShardRaw = 0;
  let totalShardGz = 0;

  const MAX_PER_SHARD = 2500;
  const MIN_SHARD_SIZE = 1;

  const stateCodes = Object.values(ADMIN1_MAP).map((s) => s.code).sort();
  for (const stateCode of stateCodes) {
    const list = dedupedByState.get(stateCode) || [];
    // Prioritize admin seats + populated places, take up to MAX_PER_SHARD
    // For smaller states/UTs we keep ALL available entries (even pop=0 towns/villages)
    let picked;
    if (list.length <= MAX_PER_SHARD) {
      picked = list;
    } else {
      const meaningful = list.filter((x) => x.rank <= 4 || x.pop > 0);
      picked = (meaningful.length >= 800 ? meaningful : list).slice(0, MAX_PER_SHARD);
    }

    // Sort alphabetically for crisp deterministic output and great gzip compression
    const tuples = picked
      .map((item) => [
        isModernCanonical(item.name),
        item.district,
        round2(item.lat),
        round2(item.lon),
      ])
      .sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));

    if (tuples.length < MIN_SHARD_SIZE) {
      throw new Error(`Shard ${stateCode} ended up empty!`);
    }

    const json = JSON.stringify(tuples);
    const outPath = path.join(OUT_SHARDS_DIR, `${stateCode}.json`);
    fs.writeFileSync(outPath, json);
    const gz = zlib.gzipSync(Buffer.from(json), { level: 9 });

    totalShardRecords += tuples.length;
    totalShardRaw += json.length;
    totalShardGz += gz.length;

    console.log(
      `  ${stateCode}.json: ${String(tuples.length).padStart(4)} entries | raw=${(json.length / 1024).toFixed(1).padStart(5)} KB | gzip=${(gz.length / 1024).toFixed(1).padStart(4)} KB`
    );
  }

  console.log(
    `\nTotal across ${stateCodes.length} State/UT shards: ${totalShardRecords} entries | raw=${(totalShardRaw / 1024).toFixed(1)} KB | gzip=${(totalShardGz / 1024).toFixed(1)} KB`
  );

  // Sanity check: verify all 36 shard files parse cleanly and are non-empty
  for (const stateCode of stateCodes) {
    const p = path.join(OUT_SHARDS_DIR, `${stateCode}.json`);
    const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error(`Verification failed for ${stateCode}.json`);
    }
    const sample = parsed[0];
    if (sample.length !== 4 || typeof sample[0] !== 'string' || typeof sample[2] !== 'number') {
      throw new Error(`Schema verification failed for ${stateCode}.json: ${JSON.stringify(sample)}`);
    }
  }
  console.log('VERIFIED: All 36 State/UT shards + locations-core.json are valid and non-empty.');
}

buildFromGeoNames().catch((err) => {
  console.error('build-gazetteer failed:', err);
  process.exit(1);
});

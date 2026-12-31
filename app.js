"use strict";

const CONFIG = window.FAMILY_DASHBOARD_CONFIG || {};
const PLACEHOLDER_URL = "PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE";
const FRONTEND_VERSION = "1.1.08";
const SAVED_USERNAME_KEY = "familyDashboardUsername";
const SESSION_TOKEN_KEY = "familyDashboardToken";
const DEFAULT_IDLE_TIMEOUT_MINUTES = 1440;
const SESSION_ACTIVITY_KEY = "familyDashboardLastActivity";
const PERSISTENT_SESSION_KEY = "myfamilySessionV2";
const INITIAL_SESSION = readInitialSession();
const LEGACY_IDLE_TIMEOUT_MINUTES = 5;
const ALLOWED_IDLE_TIMEOUT_MINUTES = [1440];
const KEEP_ALIVE_INTERVAL_MS = 2 * 60 * 1000;
const EXPENSE_COLUMN_WIDTHS_KEY = "familyDashboardExpenseColumnWidthsV5";
const LAST_EXPENSE_ACCOUNT_KEY = "familyDashboardLastExpenseAccount";
const EXPENSE_DETAIL_FILTER_IDS = ["expenseStatusFilter","expenseMemberFilter","expensePayerFilter","expenseCategoryFilter","expenseSubcategoryFilter","expenseMajorPlanFilter","expenseScopeFilter","expensePhaseFilter","expenseCostFilter","expenseSendToFilter","expenseAccountFilter","expenseSearch"];
const state = {
  token: INITIAL_SESSION.token,
  sessionSource: INITIAL_SESSION.source,
  sessionLastActivity: INITIAL_SESSION.lastActivity,
  data: null,
  dataStale: false,
  lastDataSync: null,
  view: "home",
  homeActionKind: "",
  homeActionFilter: "all",
  homeActionLimit: 4,
  targetViewMode: "portfolio",
  calendarCursor: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  pendingPhoto: null,
  pendingMemberPhoto: null,
  pendingFamilyPersonPhoto: null,
  removeFamilyPersonPhoto: false,
  pendingParentsPortrait: null,
  pendingImportantDatePhoto: null,
  removeImportantDatePhoto: false,
  otpIdentifier: "",
  otpChannel: "EMAIL",
  passwordResetIdentifier: "",
  backendVersion: "Checking…",
  expenseResize: null,
  idleTimer: null,
  lastActivityResetAt: 0,
  lastKeepAliveAt: 0,
  inlineExpenseId: "",
  expenseMobileMode: "compact",
  inlineRecurringId: "",
  recurringEditAll: false,
  categoryDraft: [],
  categoryEditIds: new Set(),
  subcategoryEditIds: new Set(),
  clockTimer: null,
  odiaMappingDateId: "",
  traditionGuideId: "",
  traditionGuidePhotos: [],
  pendingTraditionPhoto: null,
  activitiesJournalEntries: [],
  activitiesJournalPhotos: [],
  activitiesJournalLinks: [],
  activitiesJournalCatalog: {importantDates:[],festivals:[]},
  activitiesJournalTargetFilter: null,
  activitiesJournalPreset: "ALL",
  activitiesJournalCategory: "ALL",
  activitiesJournalEntryId: "",
  pendingActivitiesJournalPhoto: null,
  activitiesJournalLoadPromise: null,
  activitiesJournalLoadedAt: 0,
  smartPasteResult: null,
  lastToastText: "",
  lastToastAt: 0
};
const pendingRequests = new Map();
let refreshPromise = null;
const viewTitles = {
  home: "Family overview", expenses: "Expenditure", income: "Income", targets: "Family targets",
  dates: "Reminders", calendar: "Family calendar", activities: "Family Knowledge", diary: "Family diary", photos: "Family memories",
  experiences: "Family experiences", family: "Family tree", budget: "Smart budget planner", admin: "Administration"
};
const viewModules = { expenses: "EXPENSES", budget: "EXPENSES", income: "INCOME", targets: "TARGETS", dates: "DATES", calendar: "CALENDAR", activities: "CALENDAR", diary: "DIARY", photos: "PHOTOS", experiences: "EXPERIENCES" };
const currencySymbols = { INR: "₹", USD: "$", EUR: "€", GBP: "£" };
const DEFAULT_EXPENSE_SUBCATEGORIES = {
  "Home": ["Maintenance", "Repairs", "Rent", "Furniture", "Domestic help", "Other home"],
  "Utilities": ["Electricity", "Water", "Gas", "Internet", "Mobile", "DTH / cable"],
  "Food": ["Groceries", "Vegetables", "Dining out", "Milk", "Snacks"],
  "Health": ["Doctor", "Medicine", "Tests", "Hospital", "Fitness"],
  "Transport": ["Fuel", "Service", "Taxi", "Bus / train", "Parking", "Insurance"],
  "Education": ["Fees", "Books", "Tuition", "Courses", "Stationery"],
  "Family transfer": ["Monthly support", "Gift", "Loan", "Emergency support"],
  "Tax & insurance": ["Land tax", "Holding tax", "Property tax", "Life insurance", "Health insurance", "Vehicle insurance"],
  "Travel": ["Tickets", "Hotel", "Food", "Local travel", "Sightseeing"],
  "Shopping": ["Clothing", "Electronics", "Household", "Personal care", "Gifts"],
  "Entertainment": ["Movies", "Subscriptions", "Events", "Hobbies"],
  "Other": ["General", "Donation", "Unexpected"]
};
const ODIA_KOHINOOR_FESTIVAL_TERMS = ["makar sankranti","makara sankranti","samba dashami","saraswati puja","vasant panchami","basant panchami","magha saptami","ratha saptami","chandrabhaga","maha shivaratri","shivaratri","dola purnima","dol purnima","holi","rama navami","ram navami","pana sankranti","maha bishuba","mesha sankranti","odia new year","hanuman jayanti","akshaya tritiya","savitri amavasya","sabitri amavasya","sital sasthi","sitala sasthi","raja sankranti","raja parba","mithuna sankranti","snana purnima","rath yatra","ratha yatra","gundicha","hera panchami","bahuda","suna besha","chitalagi amavasya","gamha purnima","raksha bandhan","rakhi purnima","khudurukuni","janmashtami","nanda utsava","nuakhai","ganesh puja","ganesh chaturthi","sunia","vishwakarma puja","viswakarma puja","mahalaya","durga puja","maha saptami","maha astami","maha ashtami","maha navami","vijaya dashami","dussehra","dasara","kumar purnima","sharad purnima","gajalakshmi","kali puja","deepavali","diwali","dhanteras","bhai jiuntia","anla navami","amla navami","panchuka","kartika purnima","boita bandana","bali yatra","prathamastami","manabasa gurubar","manabasa","dhanu sankranti","sudasha brata","budhei osha","dutiya osha","dutibahana osha","chaiti mangalabar"];
function isOdiaKohinoorFestival(item){const value=normalize(item&&item.name||item||"");return ODIA_KOHINOOR_FESTIVAL_TERMS.some(function(term){return value.includes(term);});}
function odiaKohinoorFestivalName(item){const value=String(item&&item.name||item||"").trim(),normalized=normalize(value);if(/makar(?:a)? sankranti/.test(normalized))return"Makara Sankranti";if(/pana sankranti|maha bishuba|mesha sankranti|odia new year/.test(normalized))return"Maha Bishuba (Pana) Sankranti · Odia New Year";return value.replace(/\s*(?:\/|,|\band\b)\s*(?:Pongal|Bihu|Vishu|Puthandu|Poila Boishakh|Baisakhi)\b/gi,"").replace(/\s{2,}/g," ").replace(/[\s,/·-]+$/,"").trim();}

function fallbackExpenseCategories() {
  return Object.keys(DEFAULT_EXPENSE_SUBCATEGORIES).map(function (name, categoryIndex) {
    return {
      id: "CAT_" + String(categoryIndex + 1).padStart(2, "0"), name: name, active: true,
      subcategories: DEFAULT_EXPENSE_SUBCATEGORIES[name].map(function (subcategory, subcategoryIndex) {
        return { id: "SUB_" + String(categoryIndex + 1).padStart(2, "0") + "_" + String(subcategoryIndex + 1).padStart(2, "0"), name: subcategory, active: true };
      })
    };
  });
}

document.addEventListener("DOMContentLoaded", init);
window.addEventListener("message", receiveApiMessage);

function $(id) { return document.getElementById(id); }
function all(selector, root) { return Array.from((root || document).querySelectorAll(selector)); }
function h(value) {
  return String(value == null ? "" : value).replace(/[&<>'"]/g, function (char) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char];
  });
}
function todayIso() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
function currentMonth() { return todayIso().slice(0, 7); }
function memberName(id) {
  if (id === "ALL") return "Whole family";
  const member = memberById(id);
  return member ? member.name : "Family member";
}
function memberById(id) { const visible=(state.data&&state.data.members)||[],admin=(state.data&&state.data.adminMembers)||[]; return visible.concat(admin).find(function(item){return item.id===id;})||null; }
function expenseMemberId(item) { return String(item && (item.memberId || item.createdBy || item.paidBy) || "ALL"); }
function memberAvatarMarkup(id, extraClass) {
  const member = memberById(id), name = id === "ALL" ? "Whole family" : member ? member.name : "Family member";
  const className = "member-avatar" + (extraClass ? " " + extraClass : "");
  if (member && member.photoThumbData) return '<span class="'+h(className)+'"><img src="'+h(member.photoThumbData)+'" alt="'+h(name)+'" loading="lazy" decoding="async"></span>';
  return '<span class="'+h(className)+'" aria-label="'+h(name)+'">'+h(id === "ALL" ? "FH" : String(name||"?").charAt(0).toUpperCase())+'</span>';
}
function memberIdentityMarkup(id, compact) { return '<span class="member-identity'+(compact?' compact':'')+'">'+memberAvatarMarkup(id,compact?'small':'')+'<span>'+h(memberName(id))+'</span></span>'; }
function isAdmin() { return !!(state.data && state.data.user && state.data.user.role === "ADMIN"); }
function hasModuleAccess(module) { return isAdmin() || !!(state.data && state.data.user && (state.data.user.permissions || []).indexOf(module) >= 0); }
function mayDelete(item) { return isAdmin() || (item && item.createdBy === state.data.user.id); }
function memoryPhotoLimit() { return Math.max(1, Math.min(24, Number(state.data && state.data.settings && state.data.settings.memoryPhotoLimit) || 12)); }
function memoryPrintPages() { return Number(state.data && state.data.settings && state.data.settings.memoryPrintPages) === 2 ? 2 : 1; }
function canUploadMemories() {
  if (isAdmin()) return true;
  return !!(state.data && state.data.settings && state.data.settings.memoryUploadPolicy === "MEMBERS_WITH_ACCESS" && hasModuleAccess("PHOTOS"));
}
function expenseSharingEnabled() { return !!(state.data && state.data.settings && (state.data.settings.expenseSettlementEnabled === true || String(state.data.settings.expenseSettlementEnabled).toLowerCase() === "true")); }
function smartBudgetPlannerVisible() { return !!(isAdmin() || (state.data && state.data.smartBudgetPlanner && state.data.smartBudgetPlanner.enabled === true && hasModuleAccess("EXPENSES"))); }
function adjustableIdleTimeoutSupported() {
  const version = String(state.data && state.data.backendVersion || state.backendVersion || "0.0.0").split(".").map(Number);
  return (version[0] || 0) > 1 || ((version[0] || 0) === 1 && ((version[1] || 0) > 0 || ((version[1] || 0) === 0 && (version[2] || 0) >= 37)));
}
function mobileLogin() {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
}
function parseSessionRecord(value) {
  try {
    const record=JSON.parse(value||"null");
    if(!record||typeof record.token!=="string"||!record.token||!Number.isFinite(record.lastActivity)||record.lastActivity<=0)return null;
    return {token:record.token,lastActivity:record.lastActivity};
  } catch (_) { return null; }
}
function storedSession(kind) {
  try { return parseSessionRecord((kind==="local"?localStorage:sessionStorage).getItem(PERSISTENT_SESSION_KEY)); }
  catch (_) { return null; }
}
function readInitialSession() {
  const persistent=storedSession("local");
  if(persistent)return {...persistent,source:"local"};
  const temporary=storedSession("tab");
  if(temporary)return {...temporary,source:"tab"};
  // Migrate only a legacy tab's own timestamped session, never an old localStorage token.
  try {
    const token=sessionStorage.getItem(SESSION_TOKEN_KEY)||"",lastActivity=Number(sessionStorage.getItem(SESSION_ACTIVITY_KEY));
    if(token&&Number.isFinite(lastActivity)&&lastActivity>0)return {token,lastActivity,source:"legacy"};
  } catch (_) {}
  return {token:"",lastActivity:0,source:""};
}
function persistSessionActivity(timestamp, allowNew) {
  if(!state.token)return false;
  if(state.sessionSource==="local"&&!allowNew){
    const stored=storedSession("local");
    if(!stored||stored.token!==state.token)return false;
    timestamp=Math.max(timestamp,stored.lastActivity);
  }
  const value=JSON.stringify({token:state.token,lastActivity:timestamp});
  state.sessionLastActivity=timestamp;
  try {
    localStorage.setItem(PERSISTENT_SESSION_KEY,value);
    state.sessionSource="local";
    sessionStorage.removeItem(PERSISTENT_SESSION_KEY);
  } catch (_) {
    state.sessionSource="tab";
    try { sessionStorage.setItem(PERSISTENT_SESSION_KEY,value); } catch (_) {}
  }
  try { sessionStorage.removeItem(SESSION_TOKEN_KEY);sessionStorage.removeItem(SESSION_ACTIVITY_KEY);localStorage.removeItem(SESSION_TOKEN_KEY); } catch (_) {}
  return true;
}
function sessionActivityAt() {
  const record=state.sessionSource==="local"?storedSession("local"):state.sessionSource==="tab"?storedSession("tab"):null;
  if(record&&record.token===state.token)return Math.max(record.lastActivity,state.sessionLastActivity||0);
  return state.sessionLastActivity||0;
}
function checkMobileExpiry() {
  if (!state.token) return false;
  if(state.sessionSource==="local"){
    const current=storedSession("local");
    if(!current||current.token!==state.token){clearLocalSession(true);showLogin();return true;}
  }
  const last=sessionActivityAt(),now=Date.now();
  if(last>0&&last<=now+60000&&now-last<idleTimeoutMinutes()*60000)return false;
  endSession("Signed out after 24 hours of inactivity.", true);
  return true;
}
function idleTimeoutMinutes() { return DEFAULT_IDLE_TIMEOUT_MINUTES; }
function desktopIdleTimeoutMinutes() { return DEFAULT_IDLE_TIMEOUT_MINUTES; }
function idleTimeoutLabel(minutes) {
  const value = Number(minutes) || DEFAULT_IDLE_TIMEOUT_MINUTES;
  if (value === 1440) return "24 hours";
  if (value === 60) return "1 hour";
  if (value === 120) return "2 hours";
  return value + " minutes";
}
function sessionClosePolicy() { return "KEEP_UNTIL_IDLE"; }
function calendarDisplayMode() {
  const value=String(state.data&&state.data.settings&&state.data.settings.calendarDisplayMode||"ENGLISH_ODIA").toUpperCase();
  return ["ENGLISH","ODIA","ENGLISH_ODIA"].includes(value)?value:"ENGLISH_ODIA";
}
function calendarDisplayIncludes(calendar) { const mode=calendarDisplayMode(); return mode===calendar||mode.split("_").includes(calendar); }
function formatEnglishDate(iso) {
  if (!iso) return "—";
  const parts = String(iso).slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return Number(parts[2]) + " " + months[Number(parts[1]) - 1] + " " + parts[0];
}
function formatOdiaScriptDate(iso) {
  if(!iso)return "—";
  try{return new Intl.DateTimeFormat("or-IN-u-nu-orya",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(String(iso).slice(0,10)+"T00:00:00Z"));}
  catch(error){return formatEnglishDate(iso);}
}
function formatDate(iso) {
  const parts=[];
  if(calendarDisplayIncludes("ENGLISH"))parts.push(formatEnglishDate(iso));
  if(calendarDisplayIncludes("ODIA"))parts.push("ଓଡ଼ିଆ "+formatOdiaScriptDate(iso));
  return parts.length?parts.join(" · "):formatEnglishDate(iso);
}
function dayParts(iso) {
  const p = String(iso || "").slice(0, 10).split("-");
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  return { day: Number(p[2]) || "—", month: months[(Number(p[1]) || 1) - 1] };
}
const ODIA_MONTHS = {AUTO:"ଭୁବନେଶ୍ୱର ସୂର୍ୟ୍ୟୋଦୟ ତିଥି",CHAITA:"ଚୈତ୍ର",BAISAKHA:"ବୈଶାଖ",JYESTHA:"ଜ୍ୟେଷ୍ଠ",ASADHA:"ଆଷାଢ଼",SRABANA:"ଶ୍ରାବଣ",BHADRA:"ଭାଦ୍ରବ",ASWINA:"ଆଶ୍ୱିନ",KARTIKA:"କାର୍ତ୍ତିକ",MARGASIRA:"ମାର୍ଗଶିର",PAUSA:"ପୌଷ",MAGHA:"ମାଘ",PHALGUNA:"ଫାଲ୍ଗୁନ"};
const ODIA_LUNAR_MONTH_BY_SUN_SIGN = ["BAISAKHA","JYESTHA","ASADHA","SRABANA","BHADRA","ASWINA","KARTIKA","MARGASIRA","PAUSA","MAGHA","PHALGUNA","CHAITA"];
const ODIA_TITHIS = ["ପ୍ରତିପଦା","ଦ୍ୱିତୀୟା","ତୃତୀୟା","ଚତୁର୍ଥୀ","ପଞ୍ଚମୀ","ଷଷ୍ଠୀ","ସପ୍ତମୀ","ଅଷ୍ଟମୀ","ନବମୀ","ଦଶମୀ","ଏକାଦଶୀ","ଦ୍ୱାଦଶୀ","ତ୍ରୟୋଦଶୀ","ଚତୁର୍ଦ୍ଦଶୀ"];
const ODIA_PERSONAL_PANCHANG_API = "https://shastrapanchangam.com/api/v1/city/bhubaneswar/";
function isGregorianLeapYear(year) { return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0); }
function sakaMonthLengths(gregorianStartYear) { return [isGregorianLeapYear(gregorianStartYear) ? 31 : 30,31,31,31,31,31,30,30,30,30,30,30]; }
function sakaIso(year,month,day) { return String(year).padStart(4,"0")+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0"); }
function gregorianToSaka(iso) {
  const valid=validIsoDate.apply(null,String(iso||"").split("-")); if(!valid)return null;
  const date=new Date(valid+"T00:00:00Z"); let startYear=date.getUTCFullYear(); let start=new Date(Date.UTC(startYear,2,isGregorianLeapYear(startYear)?21:22));
  if(date<start){startYear-=1;start=new Date(Date.UTC(startYear,2,isGregorianLeapYear(startYear)?21:22));}
  let offset=Math.round((date-start)/86400000),month=1; const lengths=sakaMonthLengths(startYear);
  while(month<=12&&offset>=lengths[month-1]){offset-=lengths[month-1];month++;}
  return {year:startYear-78,month:month,day:offset+1,iso:sakaIso(startYear-78,month,offset+1)};
}
function sakaToGregorian(year,month,day,clamp) {
  year=Number(year);month=Number(month);day=Number(day); if(!year||month<1||month>12)return "";
  const gregorianYear=year+78,lengths=sakaMonthLengths(gregorianYear); if(clamp)day=Math.max(1,Math.min(day,lengths[month-1]));
  if(day<1||day>lengths[month-1])return ""; let offset=day-1; for(let i=1;i<month;i++)offset+=lengths[i-1];
  const date=new Date(Date.UTC(gregorianYear,2,isGregorianLeapYear(gregorianYear)?21:22)); date.setUTCDate(date.getUTCDate()+offset); return date.toISOString().slice(0,10);
}
function formatOdiaPanjika(item, mappedYear) {
  if(!item||!item.odiaMonth)return "Not recorded";
  const number=Number(item.odiaTithi||0),tithi=number===15?(item.odiaPaksha==="SHUKLA"?"ପୂର୍ଣ୍ଣିମା":"ଅମାବାସ୍ୟା"):(ODIA_TITHIS[number-1]||"ତିଥି");
  return (ODIA_MONTHS[item.odiaMonth]||item.odiaMonth)+" · "+(item.odiaPaksha==="SHUKLA"?"ଶୁକ୍ଳ ପକ୍ଷ":"କୃଷ୍ଣ ପକ୍ଷ")+" · "+tithi+((mappedYear||item.odiaYear)?" · ଓଡ଼ିଆ ସାଲ "+(mappedYear||item.odiaYear):"");
}
function addDaysIso(iso, days) {
  const parts=String(iso||"").slice(0,10).split("-").map(Number),date=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]));
  date.setUTCDate(date.getUTCDate()+Number(days||0)); return date.toISOString().slice(0,10);
}
function safeAnniversaryIso(year, month, day) {
  const lastDay=new Date(Date.UTC(Number(year),Number(month),0)).getUTCDate();
  return [String(year),String(month).padStart(2,"0"),String(Math.min(Number(day),lastDay)).padStart(2,"0")].join("-");
}
function panchangTithiIndex(day) {
  const rawTithi=day&&day.tithi,tithiObject=rawTithi&&typeof rawTithi==="object"?rawTithi:null;
  const paksha=String(tithiObject&&tithiObject.paksha||day&&day.paksha||"").toUpperCase();
  let numeric=Number(tithiObject?(tithiObject.number!==undefined?tithiObject.number:tithiObject.index):rawTithi);
  if(Number.isFinite(numeric)&&numeric>=0&&numeric<=29){numeric=Math.floor(numeric);return paksha.includes("KRISHNA")&&numeric<15?15+numeric:numeric;}
  let number=Number(tithiObject&&(tithiObject.tithi_number||tithiObject.tithiNumber)||day&&(day.tithi_number||day.tithiNumber));
  if(Number.isFinite(number)&&number>=1&&number<=15)return(paksha.includes("KRISHNA")?15:0)+number-1;
  const name=String(tithiObject&&tithiObject.name||day&&(day.tithi_name||day.tithiName)||"").toLowerCase().replace(/[^a-z]/g,"");
  if(["pournami","paurnami","purnima","poornima"].includes(name))return 14;
  if(["amavasai","amavasya","amavas"].includes(name))return 29;
  const names={prathamai:1,pratipada:1,pratipad:1,prathama:1,dwitiyai:2,dwitiya:2,dvitiya:2,tritiyai:3,tritiya:3,chaturthi:4,chaturti:4,panchami:5,shashti:6,shashthi:6,sasthi:6,saptami:7,ashtami:8,astami:8,navami:9,dashami:10,dasami:10,ekadashi:11,ekadasi:11,dwadashi:12,dvadashi:12,dwadasi:12,dvadasi:12,trayodashi:13,trayodasi:13,chaturdashi:14,chaturdasi:14};
  number=names[name];
  return number?(paksha.includes("KRISHNA")?15:0)+number-1:-1;
}
function degreesNormal(value){value=Number(value)%360;return value<0?value+360:value;}
function sinDegrees(value){return Math.sin(Number(value)*Math.PI/180);}
function cosDegrees(value){return Math.cos(Number(value)*Math.PI/180);}
function atan2Degrees(y,x){return Math.atan2(y,x)*180/Math.PI;}
function sunLongitudeAtInstant(instant){
  const julianDay=instant.getTime()/86400000+2440587.5,d=julianDay-2451543.5;
  const perihelion=282.9404+4.70935e-5*d,eccentricity=.016709-1.151e-9*d,meanAnomaly=degreesNormal(356.047+.9856002585*d);
  const eccentricAnomaly=meanAnomaly+180/Math.PI*eccentricity*sinDegrees(meanAnomaly)*(1+eccentricity*cosDegrees(meanAnomaly));
  return degreesNormal(atan2Degrees(Math.sqrt(1-eccentricity*eccentricity)*sinDegrees(eccentricAnomaly),cosDegrees(eccentricAnomaly)-eccentricity)+perihelion);
}
function odiaSolarYearForGregorian(iso){
  const date=new Date(String(iso).slice(0,10)+"T00:00:00Z"),month=date.getUTCMonth()+1,day=date.getUTCDate();
  return date.getUTCFullYear()-((month>4||(month===4&&day>=14))?593:594);
}
function calculateBhubaneswarSunriseTithi(iso){
  const valid=validIsoDate.apply(null,String(iso||"").split("-"));
  if(!valid)throw new Error("Enter a valid English date.");
  const instant=new Date(valid+"T00:30:00Z"),julianDay=instant.getTime()/86400000+2440587.5,d=julianDay-2451543.5;
  const sunPerihelion=282.9404+4.70935e-5*d,sunEccentricity=.016709-1.151e-9*d,sunMeanAnomaly=degreesNormal(356.047+.9856002585*d);
  const sunEccentricAnomaly=sunMeanAnomaly+180/Math.PI*sunEccentricity*sinDegrees(sunMeanAnomaly)*(1+sunEccentricity*cosDegrees(sunMeanAnomaly));
  const sunX=cosDegrees(sunEccentricAnomaly)-sunEccentricity,sunY=Math.sqrt(1-sunEccentricity*sunEccentricity)*sinDegrees(sunEccentricAnomaly);
  const sunLongitude=degreesNormal(atan2Degrees(sunY,sunX)+sunPerihelion),sunMeanLongitude=degreesNormal(sunMeanAnomaly+sunPerihelion);
  const node=degreesNormal(125.1228-.0529538083*d),inclination=5.1454,moonPerigee=degreesNormal(318.0634+.1643573223*d),moonEccentricity=.0549,moonMeanAnomaly=degreesNormal(115.3654+13.0649929509*d);
  let moonEccentricAnomaly=moonMeanAnomaly+180/Math.PI*moonEccentricity*sinDegrees(moonMeanAnomaly)*(1+moonEccentricity*cosDegrees(moonMeanAnomaly));
  for(let iteration=0;iteration<3;iteration++)moonEccentricAnomaly-=(moonEccentricAnomaly-180/Math.PI*moonEccentricity*sinDegrees(moonEccentricAnomaly)-moonMeanAnomaly)/(1-moonEccentricity*cosDegrees(moonEccentricAnomaly));
  const moonX=60.2666*(cosDegrees(moonEccentricAnomaly)-moonEccentricity),moonY=60.2666*Math.sqrt(1-moonEccentricity*moonEccentricity)*sinDegrees(moonEccentricAnomaly),moonTrueAnomaly=atan2Degrees(moonY,moonX),moonRadius=Math.sqrt(moonX*moonX+moonY*moonY),moonOrbitalLongitude=moonTrueAnomaly+moonPerigee;
  const moonEclipticX=moonRadius*(cosDegrees(node)*cosDegrees(moonOrbitalLongitude)-sinDegrees(node)*sinDegrees(moonOrbitalLongitude)*cosDegrees(inclination)),moonEclipticY=moonRadius*(sinDegrees(node)*cosDegrees(moonOrbitalLongitude)+cosDegrees(node)*sinDegrees(moonOrbitalLongitude)*cosDegrees(inclination));
  let moonLongitude=atan2Degrees(moonEclipticY,moonEclipticX);const moonMeanLongitude=degreesNormal(node+moonPerigee+moonMeanAnomaly),elongation=degreesNormal(moonMeanLongitude-sunMeanLongitude),argumentLatitude=degreesNormal(moonMeanLongitude-node);
  moonLongitude+=-1.274*sinDegrees(moonMeanAnomaly-2*elongation)+.658*sinDegrees(2*elongation)-.186*sinDegrees(sunMeanAnomaly)-.059*sinDegrees(2*moonMeanAnomaly-2*elongation)-.057*sinDegrees(moonMeanAnomaly-2*elongation+sunMeanAnomaly)+.053*sinDegrees(moonMeanAnomaly+2*elongation)+.046*sinDegrees(2*elongation-sunMeanAnomaly)+.041*sinDegrees(moonMeanAnomaly-sunMeanAnomaly)-.035*sinDegrees(elongation)-.031*sinDegrees(moonMeanAnomaly+sunMeanAnomaly)-.015*sinDegrees(2*argumentLatitude-2*elongation)+.011*sinDegrees(moonMeanAnomaly-4*elongation);
  const phaseAngle=degreesNormal(moonLongitude-sunLongitude),index=Math.floor(phaseAngle/12);
  const estimatedNewMoon=new Date(instant.getTime()-(phaseAngle/12.19075)*86400000);
  const newMoonJulianYear=(estimatedNewMoon.getTime()/86400000+2440587.5-2451545)/365.2425;
  const lahiriAyanamsa=23.8531+.013969*newMoonJulianYear;
  const siderealSunAtNewMoon=degreesNormal(sunLongitudeAtInstant(estimatedNewMoon)-lahiriAyanamsa);
  const odiaMonth=ODIA_LUNAR_MONTH_BY_SUN_SIGN[Math.floor(siderealSunAtNewMoon/30)];
  return {tithi:index,tithi_name:index===29?"Amavasai":["Pratipada","Dwitiya","Tritiya","Chaturthi","Panchami","Shashti","Saptami","Ashtami","Navami","Dashami","Ekadashi","Dwadashi","Trayodashi","Chaturdashi","Pournami"][index%15],paksha:index>=15?"Krishna":"Shukla",odiaYear:odiaSolarYearForGregorian(valid),odiaMonth:odiaMonth,calculation:"Bhubaneswar sunrise astronomical fallback"};
}
function automaticOdiaDetailsFromGregorian(iso){
  const calculated=calculateBhubaneswarSunriseTithi(iso),index=panchangTithiIndex(calculated);
  if(index<0)throw new Error("The Odia tithi could not be calculated.");
  return {odiaYear:String(calculated.odiaYear),odiaMonth:calculated.odiaMonth,odiaPaksha:index>=15?"KRISHNA":"SHUKLA",odiaTithi:index%15+1};
}
function automaticGregorianDatesFromOdia(odiaYear,odiaMonth,odiaPaksha,odiaTithi){
  const year=Number(odiaYear),tithi=Number(odiaTithi),month=String(odiaMonth||"").toUpperCase(),paksha=String(odiaPaksha||"").toUpperCase();
  if(!Number.isInteger(year)||year<1||!ODIA_MONTHS[month]||month==="AUTO"||!["SHUKLA","KRISHNA"].includes(paksha)||!Number.isInteger(tithi)||tithi<1||tithi>15)return [];
  const gregorianStartYear=year+593,start=new Date(Date.UTC(gregorianStartYear,3,1)),end=new Date(Date.UTC(gregorianStartYear+1,4,1)),matches=[];
  for(let cursor=new Date(start);cursor<end;cursor.setUTCDate(cursor.getUTCDate()+1)){
    const iso=cursor.toISOString().slice(0,10),details=automaticOdiaDetailsFromGregorian(iso);
    if(Number(details.odiaYear)===year&&details.odiaMonth===month&&details.odiaPaksha===paksha&&Number(details.odiaTithi)===tithi)matches.push(iso);
  }
  return matches;
}
async function fetchBrowserPanchangDay(iso, cache) {
  if(cache[iso])return cache[iso];
  if(String(iso)<"2026-10-14"||String(iso)>"2027-12-31"){const fallback=calculateBhubaneswarSunriseTithi(iso);cache[iso]=fallback;return fallback;}
  const controller=new AbortController(),timeout=setTimeout(function(){controller.abort();},12000);
  try {
    const response=await fetch(ODIA_PERSONAL_PANCHANG_API+encodeURIComponent(iso)+".json",{method:"GET",mode:"cors",cache:"no-store",signal:controller.signal,headers:{Accept:"application/json"}});
    if(!response.ok)throw new Error("Panchang service returned HTTP "+response.status+".");
    const payload=await response.json(),day=payload.day||payload.data||payload;
    if(!day||day.tithi===undefined||panchangTithiIndex(day)<0)throw new Error("Panchang data was incomplete.");
    cache[iso]=day; return day;
  } catch(error) {
    const fallback=calculateBhubaneswarSunriseTithi(iso); cache[iso]=fallback; return fallback;
  } finally { clearTimeout(timeout); }
}
async function deriveBrowserOdiaTithi(eventDate, cache) {
  const iso=String(eventDate||"").slice(0,10);
  const index=panchangTithiIndex(await fetchBrowserPanchangDay(iso,cache));
  if(index<0)throw new Error("The Panchang source did not return a usable tithi.");
  return {odiaPaksha:index>=15?"KRISHNA":"SHUKLA",odiaTithi:index%15+1};
}
async function resolveBrowserOdiaOccurrence(eventDate, odiaPaksha, odiaTithi, cache) {
  const parts=String(eventDate).split("-").map(Number),today=todayIso(); let targetYear=Number(today.slice(0,4));
  if(addDaysIso(safeAnniversaryIso(targetYear,parts[1],parts[2]),24)<today)targetYear++;
  const targetIndex=(String(odiaPaksha).toUpperCase()==="KRISHNA"?15:0)+Math.max(0,Math.min(14,Number(odiaTithi)-1));
  for(let attempt=0;attempt<2;attempt++){
    const year=targetYear+attempt,base=safeAnniversaryIso(year,parts[1],parts[2]),currentIndex=panchangTithiIndex(await fetchBrowserPanchangDay(base,cache));
    if(currentIndex<0)continue;
    const forward=(targetIndex-currentIndex+30)%30,delta=forward>15?forward-30:forward,estimate=addDaysIso(base,delta);
    for(const offset of [0,-1,1,-2,2,-3,3]){
      const candidate=addDaysIso(estimate,offset),day=await fetchBrowserPanchangDay(candidate,cache);
      if(panchangTithiIndex(day)===targetIndex&&candidate>=today)return candidate;
    }
  }
  return "";
}
function syncImportantDateCalendar() {
  const system=$("importantDateCalendarSystem").value;
  $("importantDateGregorianFields").classList.toggle("hidden",system!=="GREGORIAN");
  $("importantDateSakaFields").classList.toggle("hidden",system!=="SAKA");
  $("importantDateOdiaFields").classList.toggle("hidden",system!=="ODIA");
  $("importantDateValue").required=system==="GREGORIAN";
  ["importantDateSakaYear","importantDateSakaMonth","importantDateSakaDay"].forEach(function(id){$(id).required=system==="SAKA";});
  ["importantDateOdiaYear","importantDateOdiaMonth","importantDateOdiaPaksha","importantDateOdiaTithi","importantDateOdiaEquivalent"].forEach(function(id){$(id).required=system==="ODIA";});
  updateImportantDateConversion();
}
function updateImportantDateConversion() {
  const system=$("importantDateCalendarSystem").value; let gregorian="",saka=null,automaticOdia=null,reverseMatches=[];
  if(system==="SAKA"){
    gregorian=sakaToGregorian($("importantDateSakaYear").value,$("importantDateSakaMonth").value,$("importantDateSakaDay").value,false);
    if(gregorian){saka=gregorianToSaka(gregorian);$("importantDateValue").value=gregorian;}
  } else if(system==="ODIA"){
    reverseMatches=automaticGregorianDatesFromOdia($("importantDateOdiaYear").value,$("importantDateOdiaMonth").value,$("importantDateOdiaPaksha").value,$("importantDateOdiaTithi").value);
    gregorian=reverseMatches[0]||$("importantDateOdiaEquivalent").value;
    if(reverseMatches.length){$("importantDateOdiaEquivalent").value=gregorian;$("importantDateValue").value=gregorian;}
    saka=gregorianToSaka(gregorian);
  }
  else {gregorian=$("importantDateValue").value;saka=gregorianToSaka(gregorian);if(saka){$("importantDateSakaYear").value=saka.year;$("importantDateSakaMonth").value=String(saka.month);$("importantDateSakaDay").value=saka.day;}}
  let odiaPreview="";
  if(gregorian){
    if(system==="ODIA")odiaPreview=formatOdiaPanjika({odiaYear:$("importantDateOdiaYear").value,odiaMonth:$("importantDateOdiaMonth").value,odiaPaksha:$("importantDateOdiaPaksha").value,odiaTithi:$("importantDateOdiaTithi").value});
    else try{
      automaticOdia=automaticOdiaDetailsFromGregorian(gregorian);
      odiaPreview=formatOdiaPanjika(automaticOdia);
      if(system==="GREGORIAN"){
        $("importantDateOdiaYear").value=automaticOdia.odiaYear;
        $("importantDateOdiaMonth").value=automaticOdia.odiaMonth;
        $("importantDateOdiaPaksha").value=automaticOdia.odiaPaksha;
        $("importantDateOdiaTithi").value=automaticOdia.odiaTithi;
        $("importantDateOdiaEquivalent").value=gregorian;
      }
    }catch(error){odiaPreview="";automaticOdia=null;}
  }
  const dualPanel=$("importantDateDualCalendar"),englishValue=$("importantDateEnglishResult"),odiaValue=$("importantDateOdiaResult");
  const showDual=!!gregorian&&!!odiaPreview;
  if(dualPanel)dualPanel.classList.toggle("hidden",!showDual);
  if(englishValue)englishValue.textContent=showDual?formatEnglishDate(gregorian):"—";
  if(odiaValue)odiaValue.textContent=showDual?odiaPreview:"—";
  if(showDual&&system==="GREGORIAN"){
    $("importantDateConversion").textContent="English → Odia conversion completed automatically. No second date entry is required.";
  }else if(showDual&&system==="ODIA"){
    $("importantDateConversion").textContent="Odia → English conversion completed automatically"+(reverseMatches.length>1?". This tithi occurs on more than one sunrise date; the first date is selected and may be corrected below.":". The English equivalent has been filled below.");
  }else{
    if(dualPanel)dualPanel.classList.add("hidden");
    $("importantDateConversion").textContent=system==="SAKA"?"Enter a valid saved legacy date.":system==="ODIA"?"Enter Odia Sal, month, paksha and tithi; the English equivalent will appear automatically.":"Choose an English date; the full Odia calendar result will appear automatically.";
  }
}
function syncRecurringFrequency() { const custom=$("recurringExpenseFrequency").value==="CUSTOM"; $("recurringCustomIntervalLabel").classList.toggle("hidden",!custom); $("recurringExpenseIntervalMonths").required=custom; }
function money(value) {
  const code = (state.data && state.data.settings && state.data.settings.currency) || "INR";
  try { return new Intl.NumberFormat("en-IN", { style: "currency", currency: code, maximumFractionDigits: 2 }).format(Number(value) || 0); }
  catch (e) { return (currencySymbols[code] || "") + (Number(value) || 0).toLocaleString("en-IN"); }
}
function plural(count, singular, pluralWord) { return count + " " + (count === 1 ? singular : (pluralWord || singular + "s")); }
function normalize(value) { return String(value || "").toLowerCase().trim(); }
function debounce(callback, delay) {
  let timer = null;
  return function () {
    const args = arguments, context = this;
    clearTimeout(timer);
    timer = setTimeout(function () { callback.apply(context, args); }, delay || 120);
  };
}
function prefersReducedMotion() { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
let interfaceRevealObserver = null;
function prepareInterfaceReveal(root) {
  if (!root) return;
  const nodes = all(".hero-card,.family-strip,.summary-card,.panel,.expense-overview-dashboard,.expense-statement-intro,.target-card,.date-card,.tradition-guide-card,.experience-card,.diary-entry,.photo-card,.major-plan-card", root);
  all("img", root).forEach(function (image) {
    if (image.closest(".parents-portrait-image,.avatar,.brand-mark")) return;
    if (!image.hasAttribute("loading")) image.loading = "lazy";
    if (!image.hasAttribute("decoding")) image.decoding = "async";
  });
  if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
    nodes.forEach(function (node) { node.classList.add("ui-reveal", "is-visible"); });
    return;
  }
  if (!interfaceRevealObserver) {
    interfaceRevealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        interfaceRevealObserver.unobserve(entry.target);
      });
    }, { threshold: .06, rootMargin: "0px 0px -28px 0px" });
  }
  nodes.forEach(function (node, index) {
    if (node.classList.contains("is-visible")) return;
    node.classList.add("ui-reveal");
    node.style.setProperty("--reveal-delay", Math.min(index, 7) * 42 + "ms");
    interfaceRevealObserver.observe(node);
  });
}
function scheduleInterfaceReveal(view) {
  const root = $("view-" + view);
  if (!root) return;
  requestAnimationFrame(function () { prepareInterfaceReveal(root); });
}
function safeClockHighlight(value) { return /^#[0-9a-f]{6}$/i.test(String(value || "")) ? String(value).toLowerCase() : "#f0a7cb"; }
function mixHex(color, target, amount) {
  const source = safeClockHighlight(color).slice(1), destination = target.replace("#", "");
  const mixed = [0, 2, 4].map(function (index) {
    const start = parseInt(source.slice(index, index + 2), 16), end = parseInt(destination.slice(index, index + 2), 16);
    return Math.round(start + (end - start) * amount).toString(16).padStart(2, "0");
  });
  return "#" + mixed.join("");
}
function setClockHighlightProperties(target, value) {
  if (!target) return;
  const color = safeClockHighlight(value), rgb = [1, 3, 5].map(function (index) { return parseInt(color.slice(index, index + 2), 16); });
  target.style.setProperty("--clock-highlight", color);
  target.style.setProperty("--clock-highlight-soft", mixHex(color, "#ffffff", .72));
  target.style.setProperty("--clock-highlight-pale", mixHex(color, "#ffffff", .88));
  target.style.setProperty("--clock-highlight-deep", mixHex(color, "#1f1630", .68));
  target.style.setProperty("--clock-highlight-shadow", "rgba(" + rgb.join(",") + ",.32)");
}
function dashboardClockHighlight() { return safeClockHighlight(state.data && state.data.settings && state.data.settings.dashboardClockHighlight); }
function applyDashboardClockTheme() { setClockHighlightProperties(document.documentElement, dashboardClockHighlight()); }
function previewDashboardClockHighlight(value) {
  const preview = $("clockHighlightPreview");
  if (!preview) return;
  setClockHighlightProperties(preview, value);
}
function ordinalSuffix(day) {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return "th";
  return day % 10 === 1 ? "st" : day % 10 === 2 ? "nd" : day % 10 === 3 ? "rd" : "th";
}
function dashboardTimeZone() { return (state.data && state.data.settings && state.data.settings.timezone) || "Asia/Kolkata"; }
function dateTimeParts(date) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: dashboardTimeZone(), weekday: "long", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(date);
    return parts.reduce(function (result, part) { if (part.type !== "literal") result[part.type] = part.value; return result; }, {});
  } catch (error) {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(date);
    return parts.reduce(function (result, part) { if (part.type !== "literal") result[part.type] = part.value; return result; }, {});
  }
}
function updateDashboardClock() {
  const clock = $("dashboardDateTime");
  if (!clock || !state.data) return;
  const now = new Date(), parts = dateTimeParts(now), day = Number(parts.day) || now.getDate();
  let iso=todayIso();
  try{const zoned=new Intl.DateTimeFormat("en-CA",{timeZone:dashboardTimeZone(),year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now).reduce(function(result,part){if(part.type!=="literal")result[part.type]=part.value;return result;},{});iso=zoned.year+"-"+zoned.month+"-"+zoned.day;}catch(error){}
  const dateLabels=[];
  if(calendarDisplayIncludes("ENGLISH"))dateLabels.push(day+ordinalSuffix(day)+"-"+parts.month+"-"+parts.year+" ("+parts.weekday+")");
  if(calendarDisplayIncludes("ODIA")){try{dateLabels.push(new Intl.DateTimeFormat("or-IN-u-nu-orya",{timeZone:dashboardTimeZone(),weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(now));}catch(error){dateLabels.push(formatOdiaScriptDate(iso));}}
  const timeText=calendarDisplayMode()==="ODIA"?new Intl.DateTimeFormat("or-IN-u-nu-orya",{timeZone:dashboardTimeZone(),hour:"numeric",minute:"2-digit",hour12:true}).format(now):parts.hour+":"+parts.minute+" "+String(parts.dayPeriod||"").toUpperCase();
  clock.textContent = "◆ " + dateLabels.join(" · ") + " | " + timeText;
  if($("todayLabel"))$("todayLabel").textContent=dateLabels.join(" · ");
  clock.dateTime = now.toISOString();
}
function startDashboardClock() {
  stopDashboardClock();
  const tick = function () {
    updateDashboardClock();
    if(state.data&&state.view==="home"&&$("homeActionCentre").dataset.today!==todayIso())renderHomeActionCentre();
    state.clockTimer = setTimeout(tick, 60050 - (Date.now() % 60000));
  };
  tick();
}
function stopDashboardClock() { if (state.clockTimer) clearTimeout(state.clockTimer); state.clockTimer = null; }

function init() {
  const now = new Date();
  if (!prefersReducedMotion()) document.body.classList.add("js-motion");
  all("button:not([type])").forEach(function (button) { button.type = "button"; });
  renderVersionLabels();
  loadSavedUsername();
  $("todayLabel").textContent = now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }).toUpperCase();
  $("expenseMonth").value = currentMonth();
  $("expenseAnalysisMonth").value=currentMonth();
  $("expenseAnalysisMonth").max=currentMonth();
  $("expenseAnalysisYear").value=todayIso().slice(0,4);
  $("expenseAnalysisYear").max=todayIso().slice(0,4);
  $("expensePrintFrom").value = currentMonth() + "-01";
  $("expensePrintTo").value = todayIso();
  $("incomeMonth").value = currentMonth();
  $("diaryMonth").value = currentMonth();
  bindNavigation();
  bindDialogs();
  bindActivitiesJournalUi();
  bindPremiumUpgrade();
  bindForms();
  bindFilters();
  bindActions();
  bindNotifications();
  bindExpenseColumnResize();
  bindSessionSafety();
  $("repairSessionButton").addEventListener("click", repairBrowserSession);
  $("refreshDashboardButton").addEventListener("click", retryDashboardRefresh);
  window.addEventListener("online", renderDataStatus);
  window.addEventListener("offline", renderDataStatus);
  const configured = CONFIG.API_URL && CONFIG.API_URL !== PLACEHOLDER_URL && /^https:\/\/script\.google\.com\//.test(CONFIG.API_URL);
  if (!configured) {
    state.backendVersion = "Not connected";
    renderVersionLabels();
    $("setupHint").classList.remove("hidden");
    state.token = "";
    clearLocalSession();
    return;
  }
  if (state.token) restoreSession();
  else loadBackendVersion();
}

async function loadBackendVersion() {
  try {
    const result = await api("version", {});
    state.backendVersion = result && result.version ? String(result.version) : "Unavailable";
  } catch (error) {
    state.backendVersion = /Unknown dashboard action/i.test((error && error.message) || "") ? "Update required" : "Unavailable";
  }
  renderVersionLabels();
}

function syncPublicOtpOptions() {
  if($("loginOtpChannel"))$("loginOtpChannel").value="EMAIL";
  if($("resetOtpChannel"))$("resetOtpChannel").value="EMAIL";
}

function renderVersionLabels() {
  const backend = state.data && state.data.backendVersion ? String(state.data.backendVersion) : state.backendVersion;
  const backendLabel = /^\d/.test(backend) ? "BE v" + backend : "BE " + backend;
  const loginFrontend = $("loginFrontendVersion"), sidebarFrontend = $("sidebarFrontendVersion");
  const loginBackend = $("loginBackendVersion"), sidebarBackend = $("sidebarBackendVersion");
  if (loginFrontend) loginFrontend.textContent = "FE v" + FRONTEND_VERSION;
  if (sidebarFrontend) sidebarFrontend.textContent = "FE v" + FRONTEND_VERSION;
  if (loginBackend) { loginBackend.textContent = backendLabel; loginBackend.classList.toggle("version-warning", !/^\d/.test(backend)); }
  if (sidebarBackend) { sidebarBackend.textContent = backendLabel; sidebarBackend.classList.toggle("version-warning", !/^\d/.test(backend)); }
  if ($("loginVersion")) $("loginVersion").textContent = "FE v" + FRONTEND_VERSION + " · " + backendLabel;
  if ($("sidebarVersion")) $("sidebarVersion").textContent = "FE v" + FRONTEND_VERSION + " · " + backendLabel;
}

async function restoreSession() {
  if (checkMobileExpiry()) return;
  showLoading("Opening your family dashboard…");
  const token = state.token;
  try {
    const data = await api("bootstrap", {});
    if (!token || token !== state.token) return;
    state.data = normalizeBootstrapData(data);
    if(checkMobileExpiry())return;
    if(state.sessionSource==="legacy"||state.sessionSource==="tab"){
      const current=storedSession("local");
      if(current&&current.token!==state.token){clearLocalSession(true);showLogin();return;}
      persistSessionActivity(sessionActivityAt(),true);
    }
    noteDataSync();
    showApp();
  } catch (error) {
    if (token === state.token) {
      const message=error&&error.message||"";
      if(/session has expired|sign in again|account is inactive|invalid session|not signed in/i.test(message)){clearLocalSession();showLogin();toast(message||"Please sign in again.","error");}
      else {showLogin();toast("Could not reconnect. Refresh to retry your existing session before the 24-hour timeout.", "error");}
    }
  } finally { hideLoading(); }
}

function showApp() {
  $("loginScreen").classList.add("hidden");
  $("appShell").classList.remove("hidden");
  $("appShell").removeAttribute("inert");
  renderVersionLabels();
  renderAll();
  resetIdleTimer();
}
function showLogin() {
  closeSidebar();
  stopIdleTimer();
  stopDashboardClock();
  renderNotifications();
  $("appShell").classList.add("hidden");
  $("appShell").setAttribute("inert", "");
  $("loginScreen").classList.remove("hidden");
  loadSavedUsername();
}

function bindSessionSafety() {
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) checkMobileExpiry();
  });
  ["pointerdown", "keydown", "touchstart", "wheel"].forEach(function (eventName) {
    window.addEventListener(eventName, recordActivity, { passive: true });
  });
  window.addEventListener("pagehide", leaveDashboard);
  window.addEventListener("storage",function(event){
    if(event.key!==PERSISTENT_SESSION_KEY&&event.key!==null)return;
    if(state.token&&state.sessionSource==="local"&&!checkMobileExpiry())resetIdleTimer();
  });
  window.addEventListener("pageshow", function (event) {
    if (checkMobileExpiry() || !event.persisted) return;
    if (!state.token) { showLogin(); return; }
    resetIdleTimer();
    startDashboardClock();
  });
}

function recordActivity(event) {
  if (document.hidden || (event && event.isTrusted === false)) return;
  if (checkMobileExpiry()) return;
  if (!state.token || !state.data) return;
  const now = Date.now();
  if (now - state.lastActivityResetAt >= 1000) { state.lastActivityResetAt = now; if(!persistSessionActivity(now,false)){checkMobileExpiry();return;} resetIdleTimer(); }
  if (now - state.lastKeepAliveAt >= KEEP_ALIVE_INTERVAL_MS) {
    state.lastKeepAliveAt = now;
    api("keepAlive", {}).catch(handleSessionError);
  }
}

function resetIdleTimer() {
  stopIdleTimer();
  if (!state.token || !state.data) return;
  if (checkMobileExpiry()) return;
  const remaining=idleTimeoutMinutes()*60000-(Date.now()-sessionActivityAt());
  if (remaining<=0) {checkMobileExpiry();return;}
  state.idleTimer=setTimeout(function(){if(!checkMobileExpiry())resetIdleTimer();},remaining);
}
function stopIdleTimer() { if (state.idleTimer) clearTimeout(state.idleTimer); state.idleTimer = null; }

function clearLocalSession(preservePersistent) {
  const previousToken=state.token;
  all("dialog[open]").forEach(dialog=>dialog.close());
  state.earlierSpending=null;
  if($("projectReviewBody")){$("projectReviewBody").replaceChildren();$("projectReviewTitle").textContent="Project details";$("projectReviewMeta").textContent="";$("projectReviewDialog").dataset.targetId="";}
  state.quickTargetPhase=null;
  state.mobileDeadline = 0;
  stopIdleTimer();
  clearHomeActionCentre(true);
  clearTargetPortfolio(true);
  state.token = ""; state.data = null; state.dataStale = false; state.lastDataSync = null;
  renderFamilyFinancialReport();
  renderNotifications();
  refreshPromise = null; state.lastKeepAliveAt = 0;
  state.lastActivityResetAt = 0;
  state.sessionLastActivity=0;state.sessionSource="";
  try{
    const stored=storedSession("local");
    if(!preservePersistent&&(!stored||!previousToken||stored.token===previousToken))localStorage.removeItem(PERSISTENT_SESSION_KEY);
    localStorage.removeItem(SESSION_TOKEN_KEY);
  }catch(_){}
  try{
    sessionStorage.removeItem(PERSISTENT_SESSION_KEY);
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
    sessionStorage.removeItem(SESSION_ACTIVITY_KEY);
  }catch(_){}
}

function sendLogoutBeacon(token) {
  if (!token || !navigator.sendBeacon || !CONFIG.API_URL || CONFIG.API_URL === PLACEHOLDER_URL) return;
  try {
    const data = new FormData();
    data.append("action", "logout"); data.append("requestId", "leave_" + Date.now()); data.append("payload", JSON.stringify({ token: token }));
    navigator.sendBeacon(CONFIG.API_URL, data);
  } catch (error) { /* server idle expiry remains the safety net */ }
}

function leaveDashboard() {
  // Closing the page is not logout and must not renew the activity timestamp.
  stopIdleTimer();stopDashboardClock();
}

async function endSession(message, notifyServer) {
  const token = state.token;
  clearLocalSession();
  showLogin();
  if (notifyServer) sendLogoutBeacon(token);
  if (message) toast(message, "error");
}

function handleSessionError(error) {
  const message = (error && error.message) || "";
  if (/session has expired|sign in again|account is inactive/i.test(message)) {
    endSession(message || "Please sign in again.", false);
    return true;
  }
  return false;
}

async function repairBrowserSession() {
  const username = $("loginUsername").value.trim();
  clearLocalSession();
  if (username && $("rememberUsername").checked) localStorage.setItem(SAVED_USERNAME_KEY, username);
  try {
    await repairMyFamilyShell();
  } catch (error) { /* refresh below still repairs the page assets */ }
  const url = new URL(window.location.href); url.searchParams.set("fresh", String(Date.now())); window.location.replace(url.toString());
}
async function repairMyFamilyShell() {
  // CacheStorage and worker registrations are shared by all apps on this origin.
  const scope = new URL("./", window.location.href).href;
  const tasks = [];
  if (window.caches) tasks.push(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) {
      return key.startsWith("myfamily-shell-");
    }).map(function (key) { return caches.delete(key); }));
  }));
  if (navigator.serviceWorker) tasks.push(navigator.serviceWorker.getRegistrations().then(function (registrations) {
    return Promise.all(registrations.filter(function (registration) {
      return registration.scope === scope;
    }).map(function (registration) { return registration.unregister(); }));
  }));
  return Promise.allSettled(tasks);
}
function loadSavedUsername() { const saved = localStorage.getItem(SAVED_USERNAME_KEY) || ""; $("loginUsername").value = saved; $("rememberUsername").checked = !!saved || $("rememberUsername").checked; }
function normalizeBootstrapData(data) { const result = data || {}; ["members","familyPeople","expenses","recurringExpenses","settlements","majorPlans","majorPlanPhases","income","targets","importantDates","odiaFestivals","traditionGuides","photos","experiences","diary","stickyNotes","quickExpenseLinks"].forEach(function (key) { if (!Array.isArray(result[key])) result[key] = []; }); if (!result.settings) result.settings = {}; if (!Array.isArray(result.expenseCategories) || !result.expenseCategories.length) result.expenseCategories = fallbackExpenseCategories(); return result; }

function majorPlanById(id) { return (state.data && state.data.majorPlans || []).find(function (item) { return item.id === id; }); }
function majorPlanPhaseById(id) { return (state.data && state.data.majorPlanPhases || []).find(function (item) { return item.id === id; }); }
function majorPlanPhases(planId, includeArchived) { return (state.data && state.data.majorPlanPhases || []).filter(function (item) { return item.majorPlanId === planId && (includeArchived || item.active !== false); }).sort(function (a,b) { return Number(a.sortOrder || 0) - Number(b.sortOrder || 0); }); }
function majorPlanName(id) { const plan=majorPlanById(id); return plan ? plan.name : ""; }
function majorPlanPhaseName(id) { const phase=majorPlanPhaseById(id); return phase ? phase.name : ""; }
function majorPlanOptions(selected, includeClosed) {
  const plans=(state.data && state.data.majorPlans || []).filter(function(item){return includeClosed || String(item.status||"ACTIVE").toUpperCase()==="ACTIVE";}).slice();
  if (selected && !plans.some(function(item){return item.id===selected;})) { const selectedPlan=majorPlanById(selected); if(selectedPlan)plans.push(selectedPlan); }
  return '<option value="">Not linked to a major plan</option>'+plans.map(function(item){return '<option value="'+h(item.id)+'"'+(item.id===selected?' selected':'')+'>'+h(item.name)+(String(item.status||"ACTIVE").toUpperCase()!=="ACTIVE"?' · '+h(item.status):'')+'</option>';}).join("");
}
function majorPlanPhaseOptions(planId, selected, includeArchived) {
  const phases=majorPlanPhases(planId,includeArchived);
  if(selected&&!phases.some(function(item){return item.id===selected;})){const phase=majorPlanPhaseById(selected);if(phase&&phase.majorPlanId===planId)phases.push(phase);}
  return '<option value="">No phase</option>'+phases.map(function(item){return '<option value="'+h(item.id)+'"'+(item.id===selected?' selected':'')+'>'+h(item.name)+'</option>';}).join("");
}
function fillMajorPlanLinkSelects(planSelect, phaseSelect, selectedPlanId, selectedPhaseId, includeClosed) {
  if(!planSelect||!phaseSelect)return;
  planSelect.innerHTML=majorPlanOptions(selectedPlanId,includeClosed);
  planSelect.value=selectedPlanId||"";
  phaseSelect.innerHTML=majorPlanPhaseOptions(planSelect.value,selectedPhaseId,includeClosed);
  phaseSelect.value=selectedPhaseId||"";
  phaseSelect.disabled=!planSelect.value;
  if(planSelect.id==="expenseMajorPlan"){const fixed=!!($("expenseRecurringId").value||$("expenseMarkPaidId").value);planSelect.disabled=fixed;phaseSelect.disabled=fixed||!planSelect.value;syncQuickExpenseProjectFields();syncExpenseCostPanel();}
}

function expenseCategoryConfig() { return state.data && Array.isArray(state.data.expenseCategories) && state.data.expenseCategories.length ? state.data.expenseCategories : fallbackExpenseCategories(); }
function activeExpenseCategories() { return expenseCategoryConfig().filter(function (category) { return category.active !== false; }); }
function expenseCategoryByName(name) { return expenseCategoryConfig().find(function (category) { return category.name === name; }); }
function expenseSubcategoryNames(categoryName, includeArchived) {
  const category = expenseCategoryByName(categoryName);
  if (!category) return ["General"];
  return (category.subcategories || []).filter(function (subcategory) { return includeArchived || subcategory.active !== false; }).map(function (subcategory) { return subcategory.name; });
}
function expenseCategoryOptions(selected, includeArchived) {
  const names = (includeArchived ? expenseCategoryConfig() : activeExpenseCategories()).map(function (category) { return category.name; });
  if (selected && names.indexOf(selected) < 0) names.push(selected);
  return names.map(function (name) { return '<option value="'+h(name)+'"'+(name===selected?' selected':'')+'>'+h(name)+'</option>'; }).join("");
}
function expenseSubcategoryOptions(categoryName, selected, includeArchived) {
  const names = expenseSubcategoryNames(categoryName, includeArchived);
  if (selected && names.indexOf(selected) < 0) names.push(selected);
  return names.map(function (name) { return '<option value="'+h(name)+'"'+(name===selected?' selected':'')+'>'+h(name)+'</option>'; }).join("");
}
function fillExpenseCategorySelect(select, selected) {
  const fallback = activeExpenseCategories()[0] && activeExpenseCategories()[0].name || "Other";
  const value = selected || fallback;
  select.innerHTML = expenseCategoryOptions(value, false);
  select.value = value;
}
function fillExpenseSubcategorySelect(select, categoryName, selected) {
  const values = expenseSubcategoryNames(categoryName, false);
  const value = selected || values[0] || "General";
  select.innerHTML = expenseSubcategoryOptions(categoryName, value, false);
  select.value = value;
}

function resetActivitiesJournalFilters(preset) {
  if (typeof preset === "string") state.activitiesJournalPreset = preset || "ALL";
  state.activitiesJournalTargetFilter = null;
  state.activitiesJournalCategory = "ALL";
  $("activitiesJournalSearch").value = "";
  $("activitiesJournalYear").value = "";
  $("activitiesJournalType").value = "";
  $("activitiesJournalVisibilityFilter").value = "ALL";
  $("activitiesJournalSort").value = "UPDATED";
  $("activitiesJournalCompleteness").value = "ALL";
}
function bindNavigation() {
  all(".nav-button").forEach(function (button) {
    button.addEventListener("click", function () {
      if (button.dataset.view === "activities") {
        resetActivitiesJournalFilters(button.dataset.journalPreset || "ALL");
      }
      goTo(button.dataset.view);
      closeSidebar();
    });
  });
  all("[data-go]").forEach(function (button) { button.addEventListener("click", function () { goTo(button.dataset.go); }); });
  $("menuButton").addEventListener("click", function () { setSidebarOpen(!$("sidebar").classList.contains("open")); });
  $("mobileMoreButton").addEventListener("click", function () { setSidebarOpen(true); });
  $("sidebarShade").addEventListener("click", closeSidebar);
  $("logoutButton").addEventListener("click", logout);
  $("globalSearchButton").addEventListener("click", function () { openDialog("searchDialog"); setTimeout(function () { $("globalSearch").focus(); }, 50); });
  $("calendarPrev").addEventListener("click", function () { state.calendarCursor.setMonth(state.calendarCursor.getMonth() - 1); renderCalendar(); });
  $("calendarNext").addEventListener("click", function () { state.calendarCursor.setMonth(state.calendarCursor.getMonth() + 1); renderCalendar(); });
  $("calendarToday").addEventListener("click", function () { state.calendarCursor = new Date(new Date().getFullYear(), new Date().getMonth(), 1); renderCalendar(); });
  $("printOdiaFestivalYearbook").addEventListener("click", printOdiaFestivalYearbook);
}
function setSidebarOpen(open) {
  $("sidebar").classList.toggle("open",open);
  $("sidebarShade").classList.toggle("show",open);
  $("menuButton").setAttribute("aria-expanded",String(open));
  $("mobileMoreButton").setAttribute("aria-expanded",String(open));
}
function closeSidebar() { setSidebarOpen(false); }
function syncMobileDockSelection(view) {
  $("mobileMoreButton").classList.toggle("section-active",!["home","dates","expenses"].includes(view));
}
function goTo(view) {
  if (view === "admin" && !isAdmin()) return;
  if (view === "budget" && !smartBudgetPlannerVisible()) return toast("The Smart Budget Planner is not enabled for this account.", "error");
  if (viewModules[view] && !hasModuleAccess(viewModules[view])) return toast("Your administrator has not enabled this section for your account.", "error");
  if(view==="expenses")setExpenseWorkspace("records");
  state.view = view;
  all(".view").forEach(function (el) { const active = el.id === "view-" + view; el.classList.toggle("active", active); el.setAttribute("aria-hidden", active ? "false" : "true"); });
  all(".nav-button").forEach(function (el) {
    const sameView = el.dataset.view === view;
    const sameJournalPreset = view !== "activities" || (el.dataset.journalPreset || "ALL") === (state.activitiesJournalPreset || "ALL");
    const active = sameView && sameJournalPreset;
    el.classList.toggle("active", active);
    if (active) el.setAttribute("aria-current", "page"); else el.removeAttribute("aria-current");
  });
  syncMobileDockSelection(view);
  const activeGroupedNav = document.querySelector('.grouped-main-nav .nav-button[data-view="'+CSS.escape(view)+'"]');
  if (activeGroupedNav && activeGroupedNav.closest("details")) activeGroupedNav.closest("details").open = true;
  $("viewTitle").textContent = view === "activities" && state.activitiesJournalPreset === "ACTIVITIES"
    ? "Activities & Rituals" : (viewTitles[view] || "Family Dashboard");
  renderView(view);
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

const QUICK_ADD_ACTIONS = [
  {id:"expense",label:"Expense",module:"EXPENSES"},
  {id:"reminder",label:"Reminder",module:"DATES"},
  {id:"diary",label:"Diary",module:"DIARY"},
  {id:"photo",label:"Photo",module:"PHOTOS"},
  {id:"target",label:"Target",module:"TARGETS"},
  {id:"notice",label:"Notification",module:"STICKY_WRITE"}
];
const QUICK_ADD_KEY = "myfamily.quickAddActions.v1";
function normalizeQuickAddActions(value) {
  if (!Array.isArray(value)) return ["expense"];
  return QUICK_ADD_ACTIONS.filter(item=>value.includes(item.id)).map(item=>item.id);
}
function getQuickAddChoices() {
  try { return normalizeQuickAddActions(JSON.parse(localStorage.getItem(QUICK_ADD_KEY))); }
  catch (_) { return ["expense"]; }
}
function availableQuickAddActions() {
  if (!state.data) return [];
  const selected=getQuickAddChoices();
  return QUICK_ADD_ACTIONS.filter(item=>selected.includes(item.id) &&
    (item.id==="notice"?canManageNotifications():hasModuleAccess(item.module)));
}
function renderQuickAddControls() {
  const actions=availableQuickAddActions(),allowed=actions.map(item=>item.id),button=$("mobileQuickAddButton");
  if(!button)return;
  button.classList.toggle("quick-add-unavailable",!actions.length);
  button.disabled=!actions.length;
  button.setAttribute("aria-label",actions.length===1?"Add "+actions[0].label.toLowerCase():"Open quick entry menu");
  button.setAttribute("aria-hidden",String(!actions.length));
  all("[data-quick-add]").forEach(el=>el.classList.toggle("hidden",!allowed.includes(el.dataset.quickAdd)));
  if(!actions.length&&$("quickAddDialog").open)$("quickAddDialog").close();
}
function renderQuickAddSettings() {
  if(!isAdmin())return;
  const selected=getQuickAddChoices();
  all("[data-quick-add-setting]").forEach(input=>{input.checked=selected.includes(input.value);});
  renderQuickAddPreview();
}
function renderQuickAddPreview() {
  if(!isAdmin())return;
  const count=all("[data-quick-add-setting]:checked").length;
  const label=all("[data-quick-add-setting]:checked").map(input=>QUICK_ADD_ACTIONS.find(item=>item.id===input.value).label);
  $("quickAddSettingPreview").textContent=count===0?"The + button is hidden.":count===1?"One tap opens "+label[0].toLowerCase()+" directly.":"The + button shows "+count+" shortcuts: "+label.join(", ")+".";
}
function saveQuickAddSettings(event) {
  event.preventDefault();
  if(!isAdmin())return;
  const selection=normalizeQuickAddActions(all("[data-quick-add-setting]:checked").map(el=>el.value));
  try {
    localStorage.setItem(QUICK_ADD_KEY,JSON.stringify(selection));
    renderQuickAddControls();
    renderQuickAddSettings();
    toast("Quick entry shortcuts saved on this device.","success");
  } catch (_) { toast("This browser could not save shortcut preferences.","error"); }
}
function openQuickAdd() {
  const actions=availableQuickAddActions();
  renderQuickAddControls();
  if(actions.length===1)return activateQuickAdd(actions[0].id);
  if(actions.length>1)openDialog("quickAddDialog");
}
function activateQuickAdd(action) {
  if(!availableQuickAddActions().some(item=>item.id===action))return;
  if ($("quickAddDialog").open) $("quickAddDialog").close();
  if (action === "expense") { prepareNewDialog("expenseDialog"); setExpenseFormMode("quick"); openDialog("expenseDialog"); }
  if (action === "reminder") { prepareNewDialog("dateDialog"); openDialog("dateDialog"); }
  if (action === "diary") { prepareNewDialog("diaryDialog"); openDialog("diaryDialog"); }
  if (action === "photo") { prepareNewDialog("photoDialog"); openDialog("photoDialog"); }
  if (action === "target") { prepareNewDialog("targetDialog"); openDialog("targetDialog"); }
  if (action === "notice") openNotificationDialog("");
}
function quickExpenseDate(offset) {
  const date=new Date(); date.setDate(date.getDate()+offset);
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}
function syncQuickExpenseDate() {
  all("[data-expense-date-offset]").forEach(el=>el.setAttribute("aria-pressed",String($("expenseDate").value===quickExpenseDate(Number(el.dataset.expenseDateOffset)))));
}
// MyFamily quick entry: visual shortcuts are synced to the original validated fields.
function quickCategoryAppearance(name,index) {
  const key=String(name).toLowerCase(), matched=[
    [/food|grocer|dining|meal/, "🍴","amber"],
    [/home|house|repair|construct/, "⌂","purple"],
    [/transport|travel|vehicle|fuel/, "🚗","blue"],
    [/health|medical|medicine/, "✚","rose"],
    [/education|school|study/, "▤","blue"],
    [/utilit|electric|water|bill/, "⚡","amber"],
    [/shopping|clothing/, "▣","rose"],
    [/invest|saving|insurance/, "₹","teal"],
    [/entertain|leisure|gift/, "✦","purple"]
  ].find(item=>item[0].test(key));
  return matched?{icon:matched[1],tone:matched[2]}:{icon:"•",tone:["teal","purple","blue","amber","rose"][index%5]};
}
function syncQuickExpenseStrip(stripId,selectId,kind) {
  const strip=$(stripId),select=$(selectId);
  if(!strip||!select)return;
  const choices=Array.from(select.options).filter(option=>!option.disabled&&option.value&&(kind!=="reason"||option.value.toLowerCase()!=="general"));
  const signature=JSON.stringify(choices.map(option=>[option.value,option.textContent]));
  if(strip.dataset.signature!==signature){
    strip.replaceChildren();
    choices.forEach((option,index)=>{
      const button=document.createElement("button");
      button.type="button";button.dataset.choice=option.value;
      if(kind==="category"){
        const appearance=quickCategoryAppearance(option.textContent,index);
        button.dataset.tone=appearance.tone;
        const icon=document.createElement("span");icon.className="quick-choice-icon";icon.setAttribute("aria-hidden","true");icon.textContent=appearance.icon;button.append(icon);
      }else if(kind==="member"){
        button.dataset.tone=["teal","purple","blue","amber","rose"][index%5];
        const icon=document.createElement("span");icon.className="quick-member-initial";icon.setAttribute("aria-hidden","true");icon.textContent=option.value==="ALL"?"◇":Array.from(option.textContent.trim())[0]?.toUpperCase()||"•";button.append(icon);
      }
      const label=document.createElement("span");label.textContent=option.textContent;button.append(label);
      strip.append(button);
    });
    strip.dataset.signature=signature;
  }
  all("button[data-choice]",strip).forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.choice===select.value)));
  strip.classList.toggle("hidden",!choices.length);
}
function syncQuickExpenseChoices() {
  if(!$("expenseForm").classList.contains("quick-expense-mode"))return;
  syncQuickExpenseStrip("expenseCategoryChips","expenseCategory","category");
  
  syncQuickExpenseStrip("expenseReasonChips","expenseSubcategory","reason");
  syncQuickExpenseStrip("expensePayerChips","expensePaidByMember","member");
  syncExpenseCostPanel();
}
function bindQuickExpenseChoices() {
  [["expenseCategoryChips","expenseCategory"],["expensePayerChips","expensePaidByMember"],["expenseReasonChips","expenseSubcategory"]].forEach(([stripId,selectId])=>{
    $(stripId).addEventListener("click",event=>{
      const button=event.target.closest("button[data-choice]");
      const select=$(selectId);
      if(!button||!Array.from(select.options).some(option=>option.value===button.dataset.choice&&!option.disabled))return;
      select.value=button.dataset.choice;
      select.dispatchEvent(new Event("change",{bubbles:true}));
      if(selectId==="expenseSubcategory"){
        const reason=$("expenseReason");
        if(!reason.value.trim()||reason.value===reason.dataset.suggestion){
          reason.value=button.textContent.trim();reason.dataset.suggestion=reason.value;
        }
      }
      syncQuickExpenseChoices();
    });
  });
  ["expenseCategory","expenseMember","expenseSubcategory","expensePaidByMember","expenseSplitMethod"].forEach(id=>$(id).addEventListener("change",syncQuickExpenseChoices));
  $("expenseUseRule").addEventListener("change",()=>syncExpenseCostPanel());
  $("expenseMajorPlanPhase").addEventListener("change",()=>syncExpenseCostPanel());
  $("expenseAmount").addEventListener("input",()=>syncExpenseCostPanel());
  $("expensePaidByMember").addEventListener("change",()=>syncExpenseCostPanel());
  $("expenseShareMembers").addEventListener("change",()=>syncExpenseCostPanel());
  $("expenseSharingShortcut").addEventListener("click",()=>{
    $("expenseMoreDetails").open=true;
    $("expenseSharingFieldset").scrollIntoView({block:"nearest",behavior:"auto"});
    $("expenseSplitMethod").focus({preventScroll:true});
  });
  $("expenseCalculatorToggle").addEventListener("click",()=>{
    const opening=$("expenseCalculator").classList.contains("hidden");
    if(opening){$("expenseCalculation").value=$("expenseAmount").value;updateQuickCalculation();}
    setQuickCalculatorOpen(opening);
  });
  $("expenseCalculation").addEventListener("input",updateQuickCalculation);
  $("expenseCalculation").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();applyQuickCalculation();}});
  all("[data-calc-key]").forEach(button=>button.addEventListener("click",()=>{
    const input=$("expenseCalculation"),key=button.dataset.calcKey;
    input.value=key==="back"?input.value.slice(0,-1):(input.value+key).slice(0,80);
    updateQuickCalculation();
  }));
  $("expenseCalculatorClear").addEventListener("click",()=>{$("expenseCalculation").value="";updateQuickCalculation();});
  $("expenseCalculatorApply").addEventListener("click",applyQuickCalculation);
}
function quickCalculateAmount(expression) {
  const source=String(expression||"").replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").replace(/\s+/g,"");
  if(!source||source.length>80)return null;
  const tokens=source.match(/(?:\d+(?:\.\d*)?|\.\d+)|[()+*/-]/g)||[];
  if(tokens.join("")!==source)return null;
  let i=0;
  function atom(){
    const token=tokens[i++];
    if(token==="("){const value=sum();if(tokens[i++]!==")")throw Error("Missing parenthesis");return value;}
    if(token==="+"||token==="-")return (token==="-"?-1:1)*atom();
    if(!token||! /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(token))throw Error("Invalid number");
    return Number(token);
  }
  function product(){let value=atom();while(tokens[i]==="*"||tokens[i]==="/"){const op=tokens[i++],rhs=atom();value=op==="*"?value*rhs:value/rhs;}return value;}
  function sum(){let value=product();while(tokens[i]==="+"||tokens[i]==="-"){const op=tokens[i++],rhs=product();value=op==="+"?value+rhs:value-rhs;}return value;}
  try{const value=sum(),rounded=Math.round((value+Number.EPSILON)*100)/100;return i===tokens.length&&Number.isFinite(rounded)&&rounded>0&&Number.isSafeInteger(Math.round(rounded*100))?rounded:null;}catch(_){return null;}
}
function updateQuickCalculation() {
  const input=$("expenseCalculation"),result=quickCalculateAmount(input.value);
  $("expenseCalculationResult").textContent=result===null?(input.value?"Enter a valid positive calculation.":"Enter amounts or use the keypad."):"Total: "+money(result);
  $("expenseCalculatorApply").disabled=result===null;
}
function setQuickCalculatorOpen(open) {
  $("expenseCalculator").classList.toggle("hidden",!open);
  $("expenseCalculatorToggle").setAttribute("aria-expanded",String(open));
}
function applyQuickCalculation() {
  const result=quickCalculateAmount($("expenseCalculation").value);
  if(result===null)return;
  const amount=$("expenseAmount");amount.value=result.toFixed(2);amount.dispatchEvent(new Event("input",{bubbles:true}));
  setQuickCalculatorOpen(false);amount.focus({preventScroll:true});
}
function bindPremiumUpgrade() {
  $("mobileQuickAddButton").addEventListener("click",openQuickAdd);
  all("[data-quick-add]").forEach(button=>button.addEventListener("click",()=>activateQuickAdd(button.dataset.quickAdd)));
  $("quickAddSettingsForm").addEventListener("submit",saveQuickAddSettings);
  $("quickAddSettingsForm").addEventListener("change",renderQuickAddPreview);
  $("quickAddReset").addEventListener("click",()=>{
    if(!isAdmin())return;
    all("[data-quick-add-setting]").forEach(input=>{input.checked=input.value==="expense";});
    renderQuickAddPreview();
  });
  window.addEventListener("storage",event=>{if(event.key===QUICK_ADD_KEY||event.key===null){renderQuickAddControls();renderQuickAddSettings();}});
  $("expenseDate").addEventListener("change",syncQuickExpenseDate);
  all("[data-expense-date-offset]").forEach(button=>button.addEventListener("click",()=>{$("expenseDate").value=quickExpenseDate(Number(button.dataset.expenseDateOffset));syncQuickExpenseDate();}));
  all("button[data-quick-expense-scope]").forEach(button=>button.addEventListener("click",()=>setQuickExpenseScope(button.dataset.quickExpenseScope)));
  all("[data-admin-jump]").forEach(function (button) {
    button.addEventListener("click", function () {
      const target = $(button.dataset.adminJump);
      if (target) target.scrollIntoView({ behavior:prefersReducedMotion()?"auto":"smooth", block:"start" });
    });
  });
  all("[data-permission-preset]").forEach(function (button) {
    button.addEventListener("click", function () { applyPermissionPreset(button.dataset.permissionPreset); });
  });
  window.addEventListener("keydown", function (event) {
    if (!state.data || document.querySelector("dialog[open]") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName || "")) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openDialog("searchDialog"); setTimeout(function(){ $("globalSearch").focus(); },50); }
    if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key === "+") { event.preventDefault(); openQuickAdd(); }
  });
}

function applyPermissionPreset(preset) {
  const presets = {
    FULL:["EXPENSES","INCOME","TARGETS","DATES","CALENDAR","PHOTOS","EXPERIENCES","DIARY","STICKY_WRITE"],
    FINANCE:["EXPENSES","INCOME","TARGETS"],
    CALENDAR:["DATES","CALENDAR","STICKY_WRITE"],
    VIEW:["DATES","CALENDAR","PHOTOS","EXPERIENCES","DIARY"],
    NONE:[]
  };
  setMemberPermissions(presets[preset] || []);
}

function bindDialogs() {
  all("[data-open]").forEach(function (button) {
    button.addEventListener("click", function () {
      prepareNewDialog(button.dataset.open);
      if(button.dataset.open==="expenseDialog"&&button.dataset.quickExpense==="true")setExpenseFormMode("quick");
      openDialog(button.dataset.open);
      if(button.dataset.open==="expenseDialog"&&button.dataset.quickExpense==="true")setTimeout(function(){$("expenseAmount").focus();},80);
    });
  });
  all("[data-close]").forEach(function (button) { button.addEventListener("click", function () { button.closest("dialog").close(); }); });
  all("[data-smart-paste]").forEach(function (button) {
    button.addEventListener("click", function () { openSmartPaste(button.dataset.smartPaste || "auto"); });
  });
  all("dialog").forEach(function (dialog) {
    all("[data-close]", dialog).forEach(function (button) {
      if (!button.hasAttribute("aria-label")) button.setAttribute("aria-label", "Close dialog");
    });
    dialog.addEventListener("click", function (event) {
      // A compact sheet can resize after a child click (e.g. collapsing a project).
      // Only a click targeting the backdrop itself may dismiss the dialog.
      if(event.target!==dialog)return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
  });
  $("togglePassword").addEventListener("click", function () { $("loginPassword").type = $("loginPassword").type === "password" ? "text" : "password"; });
  $("toggleAdminMemberPassword").addEventListener("click", toggleAdminMemberPasswordVisibility);
  $("generateAdminMemberPassword").addEventListener("click", generateAdminMemberPassword);
  $("changeMyPassword").addEventListener("click", function () { if (state.data && state.data.user) openMemberPasswordDialog(state.data.user.id); });
  $("notifyEveryone").addEventListener("change", function () { $("recipientChecks").classList.toggle("hidden", $("notifyEveryone").checked); });
  $("recurringNotifyEveryone").addEventListener("change", function () { $("recurringRecipientChecks").classList.toggle("hidden", $("recurringNotifyEveryone").checked); });
  $("photoFile").addEventListener("change", previewPhoto);
  $("expenseEntryType").addEventListener("change", syncExpenseEntryType);
  $("expenseCategory").addEventListener("change", function () { populateSubcategoryOptions("expenseCategory", "expenseSubcategory", "expenseSubcategoryOptions", true); const reason=$("expenseReason"); if(reason.dataset.suggestion&&reason.value===reason.dataset.suggestion)reason.value=""; delete reason.dataset.suggestion; syncQuickExpenseChoices(); });
  $("expenseSplitMethod").addEventListener("change", syncExpenseSharingFields);
  $("expensePaidByMember").addEventListener("change", syncExpenseSharingFields);
  $("expenseMember").addEventListener("change", syncExpenseSharingFields);
  $("expenseAmount").addEventListener("input", updateExpenseShareTotal);
  bindQuickExpenseChoices();
  $("expenseShareMembers").addEventListener("change", syncExpenseSharingFields);
  $("recurringExpenseCategory").addEventListener("change", function () { populateSubcategoryOptions("recurringExpenseCategory", "recurringExpenseSubcategory", "recurringExpenseSubcategoryOptions", true); });
  $("recurringExpenseFrequency").addEventListener("change", syncRecurringFrequency);
  $("importantDateCalendarSystem").addEventListener("change", function(){if(!$("importantDateId").value&&isAdmin())$("importantDateReminderBasis").value="GREGORIAN_ODIA";syncImportantDateCalendar();});
  $("importantDateValue").addEventListener("input", updateImportantDateConversion);
  ["importantDateSakaYear","importantDateSakaMonth","importantDateSakaDay"].forEach(function(id){$(id).addEventListener("input",updateImportantDateConversion);$(id).addEventListener("change",updateImportantDateConversion);});
  ["importantDateOdiaYear","importantDateOdiaMonth","importantDateOdiaPaksha","importantDateOdiaTithi"].forEach(function(id){$(id).addEventListener("input",updateImportantDateConversion);$(id).addEventListener("change",updateImportantDateConversion);});
  $("importantDateOdiaEquivalent").addEventListener("change",function(){
    if($("importantDateCalendarSystem").value!=="ODIA"||!this.value)return;
    $("importantDateValue").value=this.value;
    $("importantDateEnglishResult").textContent=formatEnglishDate(this.value);
    $("importantDateConversion").textContent="Verified English-date correction applied by the administrator.";
  });
  $("expenseMajorPlan").addEventListener("change", function () { fillMajorPlanLinkSelects($("expenseMajorPlan"), $("expenseMajorPlanPhase"), $("expenseMajorPlan").value, "", false); });
  $("recurringExpenseMajorPlan").addEventListener("change", function () { fillMajorPlanLinkSelects($("recurringExpenseMajorPlan"), $("recurringExpenseMajorPlanPhase"), $("recurringExpenseMajorPlan").value, "", false); });
  $("addMajorPlanPhase").addEventListener("click", function () { addMajorPlanPhaseRow(); });
  $("majorPlanAmount").addEventListener("input", updateMajorPlanPhaseBudgetSummary);
  $("majorPlanPhaseList").addEventListener("input", updateMajorPlanPhaseBudgetSummary);
  $("expenseCategoryAddForm").addEventListener("submit", addExpenseCategoryDraft);
  $("saveExpenseCategories").addEventListener("click", saveExpenseCategories);
  $("odiaMappingForm").addEventListener("submit", saveOdiaReminderMapping);
  $("smartPasteAnalyze").addEventListener("click", analyzeSmartPaste);
  $("smartPasteClear").addEventListener("click", resetSmartPaste);
  $("smartPasteUse").addEventListener("click", applySmartPasteResult);
  $("smartPasteType").addEventListener("change", function () { if ($("smartPasteText").value.trim()) analyzeSmartPaste(); });
  $("smartPasteText").addEventListener("paste", function () { setTimeout(function () { if ($("smartPasteText").value.trim()) analyzeSmartPaste(); }, 80); });
}
function openDialog(id) { const dialog = $(id); if(id==="expenseDialog")syncExpenseCostPanel(); if (dialog && !dialog.open) dialog.showModal(); }
function prepareNewDialog(id) {
  const defaults = {
    expenseDialog: ["expenseForm", "expenseId", "expenseDate"], recurringExpenseDialog: ["recurringExpenseForm", "recurringExpenseId", "recurringExpenseDueDate"], incomeDialog: ["incomeForm", "incomeId", "incomeDate"],
    dateDialog: ["dateForm", "importantDateId", "importantDateValue"], memberDialog: ["memberForm", "memberId", null],
    experienceDialog: ["experienceForm", "experienceId", "experienceDate"], diaryDialog: ["diaryForm", "diaryId", "diaryDate"], majorPlanDialog: ["majorPlanForm", "majorPlanId", "majorPlanStartDate"]
  };
  if (defaults[id]) {
    $(defaults[id][0]).reset();
    $(defaults[id][1]).value = "";
    if (defaults[id][2]) $(defaults[id][2]).value = todayIso();
  }
  if (id === "expenseDialog") { delete $("expenseForm").dataset.costKey; $("expenseUseRule").checked=false; $("expenseRecurringId").value = ""; $("expenseMarkPaidId").value = ""; $("expenseRecurringNote").textContent = ""; $("expenseRecurringNote").classList.add("hidden"); $("expenseEntryType").disabled = false; $("expenseEntryType").value = "REGULAR"; fillMemberSelect($("expenseMember"), "ALL", true); fillExpenseCategorySelect($("expenseCategory"), activeExpenseCategories().some(function(category){return category.name==="Home";}) ? "Home" : ""); populateSubcategoryOptions("expenseCategory", "expenseSubcategory", "expenseSubcategoryOptions", true); fillMajorPlanLinkSelects($("expenseMajorPlan"),$("expenseMajorPlanPhase"),"","",false); resetExpenseSharingForm(); $("expenseFromAccount").value=localStorage.getItem(LAST_EXPENSE_ACCOUNT_KEY)||""; setExpenseFormMode("full"); $("expenseDialogTitle").textContent = "Add paid expenditure"; syncExpenseEntryType(); }
  if (id === "recurringExpenseDialog") { $("recurringExpenseDialogTitle").textContent = "Add regular payment"; fillMemberSelect($("recurringExpenseMember"), "ALL", true); fillExpenseCategorySelect($("recurringExpenseCategory"), activeExpenseCategories().some(function(category){return category.name==="Utilities";}) ? "Utilities" : ""); populateSubcategoryOptions("recurringExpenseCategory", "recurringExpenseSubcategory", "recurringExpenseSubcategoryOptions", true); fillMajorPlanLinkSelects($("recurringExpenseMajorPlan"),$("recurringExpenseMajorPlanPhase"),"","",false); $("recurringExpenseFrequency").value="MONTHLY"; $("recurringExpenseIntervalMonths").value="1"; syncRecurringFrequency(); $("recurringNotifyEveryone").checked = true; $("recurringRecipientChecks").classList.add("hidden"); renderRecurringRecipientChecks([]); }
  if (id === "majorPlanDialog") { $("majorPlanDialogTitle").textContent="Create major plan"; $("majorPlanStartDate").value=todayIso(); const target=new Date(); target.setFullYear(target.getFullYear()+1); $("majorPlanTargetDate").value=[target.getFullYear(),String(target.getMonth()+1).padStart(2,"0"),String(target.getDate()).padStart(2,"0")].join("-"); fillMemberSelect($("majorPlanOwner"),"ALL",true); setupProjectCostEditor(); $("majorPlanPhaseList").innerHTML=""; ["Planning / approvals","Main work","Finishing"].forEach(function(name){addMajorPlanPhaseRow({name:name,proposedAmount:""});}); updateMajorPlanPhaseBudgetSummary(); }
  if (id === "bulkExpenseDialog") $("bulkExpenseForm").reset();
  if (id === "incomeDialog") { $("incomeDialogTitle").textContent = "Add income"; fillMemberSelect($("incomeReceivedBy"), state.data.user.id); }
  if (id === "targetDialog") { $("targetForm").reset(); resetTargetEditor(); $("targetDueDate").value = todayIso(); fillMemberSelect($("targetOwner"), state.data.user.id, true); }
  if (id === "contributionDialog") { $("contributionForm").reset(); $("contributionDate").value = todayIso(); }
  if (id === "dateDialog") { $("dateDialogTitle").textContent = "Add important date"; $("importantDateCalendarSystem").value="GREGORIAN"; $("importantDateReminderBasis").value="GREGORIAN_ODIA"; $("importantDateOdiaMonth").value="BAISAKHA"; $("importantDateOdiaPaksha").value="SHUKLA"; $("importantDateOdiaTithi").value="1"; $("importantDateOdiaEquivalent").value=todayIso(); state.pendingImportantDatePhoto=null; state.removeImportantDatePhoto=false; $("importantDatePhotoFile").value=""; setImportantDatePhotoPreview(null); $("removeImportantDatePhoto").classList.add("hidden"); $("importantDateAdminControls").classList.toggle("hidden",!isAdmin()); const saka=gregorianToSaka($("importantDateValue").value||todayIso()); if(saka){$("importantDateSakaYear").value=saka.year;$("importantDateSakaMonth").value=String(saka.month);$("importantDateSakaDay").value=saka.day;} syncImportantDateCalendar(); $("notifyEveryone").checked = true; $("recipientChecks").classList.add("hidden"); renderRecipientChecks([]); }
  if (id === "photoDialog") { $("photoForm").reset(); $("photoTakenDate").value = todayIso(); $("photoPreview").classList.add("hidden"); state.pendingPhoto = null; }
  if (id === "memberDialog") { $("memberDialogTitle").textContent = "Add family member"; $("memberActive").checked = true; $("memberPasswordLogin").checked = true; $("memberOtpLogin").checked = false; $("memberPassword").required = true; setMemberPermissions(["EXPENSES","INCOME","TARGETS","DATES","CALENDAR","PHOTOS","EXPERIENCES","DIARY"]); syncMemberAccessRole(); syncMemberLoginMethods(); }
  if (id === "familyPersonDialog") prepareFamilyPersonDialog();
  if (id === "experienceDialog") $("experienceDialogTitle").textContent = "Add experience";
  if (id === "diaryDialog") $("diaryDialogTitle").textContent = "Write diary entry";
  if (id === "expenseCategoryDialog") { state.categoryDraft = JSON.parse(JSON.stringify(expenseCategoryConfig())); state.categoryEditIds.clear(); state.subcategoryEditIds.clear(); $("newExpenseCategoryName").value = ""; renderExpenseCategoryManager(); }
  if (id === "quickExpenseLinkDialog") prepareQuickExpenseLinkDialog();
}

function activeQuickExpenseProject(id) {
  const plan=majorPlanById(id);
  return !!(plan&&String(plan.status||"ACTIVE").toUpperCase()==="ACTIVE");
}
function quickExpenseScope() {
  return $("expenseForm").dataset.quickExpenseDestination==="project"?"project":"regular";
}
function syncQuickExpenseProjectFields() {
  const form=$("expenseForm"),plan=$("expenseMajorPlan"),phase=$("expenseMajorPlanPhase");
  if(!form||!plan||!phase)return;
  const project=form.classList.contains("quick-expense-mode")&&quickExpenseScope()==="project";
  plan.required=project;
  if(plan.options.length)plan.options[0].textContent=project?"Choose project":"Not linked to a major plan";
  $("expensePlanLabel").textContent=project?"Project":"Major plan (optional)";
  $("quickExpenseNoProjects").classList.toggle("hidden",!project||((state.data||{}).majorPlans||[]).some(item=>activeQuickExpenseProject(item.id)));
}
function setQuickExpenseScope(mode) {
  const form=$("expenseForm");
  if(!form.classList.contains("quick-expense-mode"))return;
  const scope=mode==="project"?"project":"regular";
  form.dataset.quickExpenseDestination=scope;
  all("button[data-quick-expense-scope]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.quickExpenseScope===scope)));
  $("quickExpenseProjectSlot").classList.toggle("hidden",scope!=="project");
  if(scope==="regular")fillMajorPlanLinkSelects($("expenseMajorPlan"),$("expenseMajorPlanPhase"),"","",false);
  syncQuickExpenseProjectFields();
}
function setExpenseFormMode(mode) {
  const quick=mode==="quick",form=$("expenseForm"),details=$("expenseMoreDetails");
  if(!form||!details)return;
  form.classList.toggle("quick-expense-mode",quick);
  $("expenseQuickDates").classList.toggle("hidden",!quick);
  $("expenseSaveAnother").classList.toggle("hidden",!quick);
  $("quickExpenseScope").classList.toggle("hidden",!quick);
  $("expenseForm").querySelector(".expense-save-primary").textContent=quick?"Save expense":"Save expenditure";
  $("expenseQuickCurrency").textContent=currencySymbols[((state.data||{}).settings||{}).currency]||"₹";
  if(quick){
    $("quickExpenseProjectSlot").appendChild($("expensePlanFields"));
    setQuickExpenseScope($("expenseMajorPlan").value?"project":"regular");
  }else{
    $("expenseFullProjectSlot").appendChild($("expensePlanFields"));
    $("quickExpenseProjectSlot").classList.add("hidden");
    delete form.dataset.quickExpenseDestination;
    syncQuickExpenseProjectFields();
  }
  syncQuickExpenseDate();
  details.open=!quick;
  setQuickCalculatorOpen(false);
  $("expenseCalculation").value="";
  delete $("expenseReason").dataset.suggestion;
  if(quick)syncQuickExpenseChoices();
  syncExpenseCostPanel();
  if(quick&&!$("expenseId").value&&!$("expenseRecurringId").value&&!$("expenseMarkPaidId").value)$("expenseDialogTitle").textContent="Add expense";
}

function openSmartPaste(preferredType) {
  resetSmartPaste();
  const choice = String(preferredType || "auto").toUpperCase();
  $("smartPasteType").value = ["EXPENSE", "EVENT"].indexOf(choice) >= 0 ? choice : "AUTO";
  openDialog("smartPasteDialog");
  setTimeout(function () { $("smartPasteText").focus(); }, 60);
}

function resetSmartPaste() {
  state.smartPasteResult = null;
  $("smartPasteText").value = "";
  $("smartPastePreview").classList.add("hidden");
  $("smartPasteFieldList").innerHTML = "";
  $("smartPasteWarning").textContent = "";
  $("smartPasteWarning").classList.add("hidden");
  $("smartPasteUse").disabled = true;
}

function smartPasteValidIso(year, month, day) {
  const y = Number(year), m = Number(month), d = Number(day), date = new Date(y, m - 1, d);
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return "";
  return [String(y).padStart(4, "0"), String(m).padStart(2, "0"), String(d).padStart(2, "0")].join("-");
}

function smartPasteDate(text) {
  const source = String(text || ""), lower = source.toLowerCase(), now = new Date();
  if (/\btomorrow\b/.test(lower)) { now.setDate(now.getDate() + 1); return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-"); }
  if (/\btoday\b/.test(lower)) return todayIso();
  let match = source.match(/\b(20\d{2}|19\d{2})[\/.\-](\d{1,2})[\/.\-](\d{1,2})\b/);
  if (match) return smartPasteValidIso(match[1], match[2], match[3]);
  match = source.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](20\d{2}|19\d{2})\b/);
  if (match) return smartPasteValidIso(match[3], match[2], match[1]);
  const months = { jan:1,january:1,feb:2,february:2,mar:3,march:3,apr:4,april:4,may:5,jun:6,june:6,jul:7,july:7,aug:8,august:8,sep:9,sept:9,september:9,oct:10,october:10,nov:11,november:11,dec:12,december:12 };
  match = lower.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})[,]?\s+(20\d{2}|19\d{2})\b/);
  if (match && months[match[2]]) return smartPasteValidIso(match[3], months[match[2]], match[1]);
  match = lower.match(/\b([a-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?[,]?\s+(20\d{2}|19\d{2})\b/);
  if (match && months[match[1]]) return smartPasteValidIso(match[3], months[match[1]], match[2]);
  return "";
}

function smartPasteAmount(text) {
  const source = String(text || "");
  let match = source.match(/(?:₹|\brs\.?|\binr\b)\s*[:=\-]?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i);
  if (!match) match = source.match(/\b(?:amount|total|paid|spent|cost|fare|bill)\s*(?:is|was|of|:|=|\-)?\s*(?:₹|rs\.?|inr)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i);
  return match ? Number(match[1].replace(/,/g, "")) : 0;
}

function smartPasteTime(text) {
  const match = String(text || "").match(/\b(?:at\s+)?(\d{1,2}[:.]\d{2}\s*(?:a\.?m\.?|p\.?m\.?)?|\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?))\b/i);
  return match ? match[1].replace(".", ":").replace(/\./g, "").toUpperCase() : "";
}

function smartPasteCleanValue(value) {
  return String(value || "").replace(/^[\s:;,.\-]+|[\s:;,.\-]+$/g, "").split(/\s+(?:on|via|using|through|from|for|dated)\s+/i)[0].trim().slice(0, 100);
}

function smartPastePayee(text) {
  const source = String(text || "");
  let match = source.match(/\b(?:merchant|vendor|payee|send\s+to)\s*[:=\-]\s*([^\n;]+)/i);
  if (!match) match = source.match(/\b(?:paid|sent|transferred)(?:\s+(?:₹|rs\.?|inr)?\s*[0-9][0-9,.]*)?\s+to\s+([^\n;,]+)/i);
  return match ? smartPasteCleanValue(match[1]) : "";
}

function smartPasteAccount(text) {
  const source = String(text || "");
  let match = source.match(/\b(?:from\s+(?:account|acct)|account|acct)\s*[:=\-]?\s*([^\n;,]+)/i);
  if (!match) match = source.match(/\b(?:via|using|through|by)\s+(UPI|cash|credit card|debit card|[^\n;,]+)/i);
  return match ? smartPasteCleanValue(match[1]) : "";
}

function smartPasteCategory(text) {
  const lower = String(text || "").toLowerCase(), categories = activeExpenseCategories();
  const groups = [
    ["Travel", ["travel","trip","flight","train","hotel","ticket","tour"]], ["Transport", ["fuel","petrol","diesel","taxi","cab","uber","ola","parking","vehicle","bus"]],
    ["Food", ["food","grocery","groceries","restaurant","dining","vegetable","milk","snack"]], ["Health", ["doctor","hospital","medicine","medical","clinic","test","pharmacy"]],
    ["Utilities", ["electricity","water bill","gas bill","internet","mobile bill","broadband","dth"]], ["Education", ["school","college","tuition","course","book","fees","stationery"]],
    ["Home", ["house","home","cement","contractor","repair","maintenance","furniture","rent"]], ["Tax & insurance", ["tax","insurance","khajana"]],
    ["Shopping", ["shopping","clothes","clothing","electronics","household","gift"]], ["Entertainment", ["movie","subscription","event","hobby"]],
    ["Family transfer", ["family transfer","monthly support","loan","emergency support","sent to brother"]]
  ];
  const direct = categories.find(function (category) { return lower.indexOf(String(category.name).toLowerCase()) >= 0; });
  if (direct) return direct.name;
  for (let index = 0; index < groups.length; index += 1) {
    if (!groups[index][1].some(function (word) { return lower.indexOf(word) >= 0; })) continue;
    const match = categories.find(function (category) { return normalize(category.name) === normalize(groups[index][0]); });
    if (match) return match.name;
  }
  const other = categories.find(function (category) { return normalize(category.name) === "other"; });
  return other ? other.name : (categories[0] ? categories[0].name : "Other");
}

function smartPasteSubcategory(category, text) {
  const lower = String(text || "").toLowerCase(), names = expenseSubcategoryNames(category, false);
  const direct = names.find(function (name) { return lower.indexOf(String(name).toLowerCase()) >= 0; });
  if (direct) return direct;
  const aliases = [["Fuel",["petrol","diesel","fuel"]],["Taxi",["taxi","cab","uber","ola"]],["Tickets",["ticket","flight","train"]],["Hotel",["hotel","stay","accommodation"]],["Medicine",["medicine","pharmacy"]],["Doctor",["doctor","clinic"]],["Groceries",["grocery","groceries"]],["Electricity",["electricity","power bill"]],["Internet",["internet","broadband"]],["Maintenance",["maintenance","repair"]],["General",[]]];
  for (let index = 0; index < aliases.length; index += 1) {
    if (aliases[index][1].some(function (word) { return lower.indexOf(word) >= 0; })) {
      const match = names.find(function (name) { return normalize(name) === normalize(aliases[index][0]); });
      if (match) return match;
    }
  }
  return names[0] || "General";
}

function smartPasteEventType(text) {
  const lower = String(text || "").toLowerCase();
  if (lower.indexOf("death anniversary") >= 0) return "Death anniversary";
  if (lower.indexOf("birthday") >= 0 || lower.indexOf("birth day") >= 0) return "Birthday";
  if (lower.indexOf("anniversary") >= 0) return "Anniversary";
  if (/appointment|meeting|doctor|interview/.test(lower)) return "Appointment";
  if (/renew|expiry|expires/.test(lower)) return "Renewal";
  if (/payment|pay by|due/.test(lower)) return "Payment";
  return "Other";
}

function smartPasteEventTitle(text) {
  const lines = String(text || "").split(/\n+/).map(function (line) { return line.replace(/^\s*[-*•\d.)]+\s*/, "").trim(); }).filter(Boolean);
  const preferred = lines.find(function (line) { return /flight|train|hotel|trip|travel|visit|meeting|appointment|birthday|anniversary|renewal|departure|arrival/i.test(line); }) || lines[0] || "New event";
  return preferred.replace(/\b(?:20\d{2}|19\d{2})[\/.\-]\d{1,2}[\/.\-]\d{1,2}\b/g, "").replace(/\b\d{1,2}[\/.\-]\d{1,2}[\/.\-](?:20\d{2}|19\d{2})\b/g, "").replace(/\s{2,}/g, " ").replace(/[,:;\-\s]+$/g, "").slice(0, 100) || "New event";
}

function parseSmartPaste(text, preferredType) {
  const source = String(text || "").replace(/\r/g, "").trim(), lower = source.toLowerCase();
  if (!source) return null;
  const amount = smartPasteAmount(source), date = smartPasteDate(source), time = smartPasteTime(source);
  const expenseScore = (amount ? 3 : 0) + ((source.indexOf("₹") >= 0 || /\brs\.?\b|\binr\b/.test(lower)) ? 2 : 0) + (/paid|spent|expense|payment|bill|receipt|upi|cash|account|merchant/.test(lower) ? 3 : 0);
  const eventScore = (date ? 2 : 0) + (/itinerary|flight|train|hotel|travel|trip|departure|arrival|visit|meeting|appointment|birthday|anniversary|check.?in|boarding/.test(lower) ? 4 : 0) + (time ? 1 : 0);
  const selected = String(preferredType || "AUTO").toUpperCase(), kind = selected === "EXPENSE" || selected === "EVENT" ? selected : (expenseScore > eventScore ? "EXPENSE" : "EVENT");
  if (kind === "EXPENSE") {
    const category = smartPasteCategory(source), payee = smartPastePayee(source), account = smartPasteAccount(source), warnings = [];
    if (!amount) warnings.push("No amount was recognised. Enter it before saving.");
    if (!date) warnings.push("No complete date was recognised. Today has been inserted—please check it.");
    if (!payee) warnings.push("Recipient / merchant was not clear.");
    if (!account) warnings.push("Payment account or mode was not clear.");
    return { kind:kind, confidence:Math.min(98, 28 + (amount?24:0) + (date?18:0) + (payee?14:0) + (account?8:0) + (category?8:0)), warnings:warnings, fields:{ date:date || todayIso(), amount:amount || "", sentTo:payee, fromAccount:account, category:category, subcategory:smartPasteSubcategory(category, source), reason:source.slice(0,500) } };
  }
  const eventType = smartPasteEventType(source), title = smartPasteEventTitle(source), eventWarnings = [];
  if (!date) eventWarnings.push("No complete date was recognised. Today has been inserted—please check it.");
  if (!time) eventWarnings.push("No time was recognised; add it to Notes if required.");
  const annual = ["Birthday","Anniversary","Death anniversary"].indexOf(eventType) >= 0;
  return { kind:kind, confidence:Math.min(98, 35 + (date?30:0) + (title?20:0) + (time?8:0)), warnings:eventWarnings, fields:{ date:date || todayIso(), title:title, eventType:eventType, occasionLabel:annual ? title + " as per English calendar" : (/itinerary|travel|trip|flight|train|hotel/i.test(source) ? "Travel itinerary" : "Imported from pasted text"), repeatYearly:annual, notes:(time ? "Time: " + time + "\n" : "") + source.slice(0,260) } };
}

function analyzeSmartPaste() {
  const text = $("smartPasteText").value.trim();
  if (!text) return toast("Paste an expense, itinerary or event message first.", "error");
  const result = parseSmartPaste(text, $("smartPasteType").value);
  if (!result) return;
  state.smartPasteResult = result;
  const labels = result.kind === "EXPENSE" ? [["Date",result.fields.date],["Amount",result.fields.amount ? money(result.fields.amount) : "Needs entry"],["Send to",result.fields.sentTo || "Needs entry"],["From account",result.fields.fromAccount || "Needs entry"],["Category",result.fields.category + " / " + result.fields.subcategory],["Reason",result.fields.reason]] : [["Date",result.fields.date],["Title",result.fields.title],["Type",result.fields.eventType],["Repeat",result.fields.repeatYearly ? "Every year" : "One time"],["Details",result.fields.notes]];
  $("smartPastePreviewTitle").textContent = result.kind === "EXPENSE" ? "Expense detected" : "Itinerary / event detected";
  $("smartPasteConfidence").textContent = result.confidence + "% confidence";
  $("smartPasteConfidence").classList.toggle("needs-review", result.confidence < 75);
  $("smartPasteFieldList").innerHTML = labels.map(function (item) { return '<div><span>'+h(item[0])+'</span><strong>'+h(item[1])+'</strong></div>'; }).join("");
  $("smartPasteWarning").textContent = result.warnings.join(" ");
  $("smartPasteWarning").classList.toggle("hidden", !result.warnings.length);
  $("smartPastePreview").classList.remove("hidden");
  $("smartPasteUse").disabled = false;
  $("smartPasteUse").textContent = result.kind === "EXPENSE" ? "Review in Expenditure form" : "Review in Important Date form";
}

function applySmartPasteResult() {
  const result = state.smartPasteResult;
  if (!result) return;
  $("smartPasteDialog").close();
  if (result.kind === "EXPENSE") {
    prepareNewDialog("expenseDialog");
    $("expenseDate").value = result.fields.date;
    $("expenseAmount").value = result.fields.amount;
    fillExpenseCategorySelect($("expenseCategory"), result.fields.category);
    fillExpenseSubcategorySelect($("expenseSubcategory"), result.fields.category, result.fields.subcategory);
    $("expenseSendTo").value = result.fields.sentTo;
    $("expenseFromAccount").value = result.fields.fromAccount;
    $("expenseReason").value = result.fields.reason;
    $("expenseDialogTitle").textContent = "Review pasted expenditure";
    openDialog("expenseDialog");
    setTimeout(function () { (result.fields.amount ? (result.fields.sentTo ? (result.fields.fromAccount ? $("expenseReason") : $("expenseFromAccount")) : $("expenseSendTo")) : $("expenseAmount")).focus(); }, 80);
    return;
  }
  prepareNewDialog("dateDialog");
  $("importantDateCalendarSystem").value = "GREGORIAN";
  $("importantDateValue").value = result.fields.date;
  $("importantDateTitle").value = result.fields.title;
  $("importantDateOccasion").value = result.fields.occasionLabel;
  $("importantDateType").value = result.fields.eventType;
  $("importantDateRepeat").checked = result.fields.repeatYearly;
  $("importantDateReminderBasis").value = "GREGORIAN_ODIA";
  $("importantDateNotes").value = result.fields.notes.slice(0,300);
  $("dateDialogTitle").textContent = "Review pasted itinerary / event";
  syncImportantDateCalendar();
  updateImportantDateConversion();
  openDialog("dateDialog");
}

function syncExpenseEntryType() {
  const planned = $("expenseEntryType").value === "PREPLANNED";
  const specialPayment = !!($("expenseRecurringId").value || $("expenseMarkPaidId").value);
  const label = $("expenseDateLabel");
  $("expensePayerLabel").textContent=planned?"Expected payer":"Paid by";
  if (label && label.firstChild) label.firstChild.nodeValue = planned ? "Planned date" : "Date paid";
  if (!specialPayment) $("expenseDialogTitle").textContent = planned ? ($("expenseId").value ? "Edit preplanned expenditure" : "Add preplanned expenditure") : ($("expenseId").value ? "Edit expenditure" : "Add paid expenditure");
}

function resetExpenseSharingForm(expense) {
  const item=expense||{}, enabled=expenseSharingEnabled();
  $("expenseSharingFieldset").classList.toggle("hidden",!enabled);
  fillMemberSelect($("expensePaidByMember"),item.paidByMemberId||item.createdBy||state.data.user.id,false);
  if(!$("expensePaidByMember").value){const option=document.createElement("option");option.value="";option.textContent="Choose payer";option.disabled=true;option.selected=true;$("expensePaidByMember").prepend(option);}
  $("expenseSplitMethod").value=enabled&&["EQUAL","CUSTOM"].indexOf(String(item.splitMethod||"").toUpperCase())>=0?String(item.splitMethod).toUpperCase():"PERSONAL";
  const selected=String(item.sharedWithIds||"").split(",").filter(Boolean), shares=parseExpenseShares(item.shareAmounts);
  $("expenseShareMembers").innerHTML=(state.data.members||[]).map(function(member){return '<label class="expense-share-member">'+memberAvatarMarkup(member.id,"tiny")+'<input type="checkbox" name="expenseShareMember" value="'+h(member.id)+'" '+(selected.indexOf(member.id)>=0?'checked':'')+'><span>'+h(member.name)+'</span></label>';}).join("");
  renderExpenseCustomShares(shares);
  syncExpenseSharingFields();
  syncExpenseCostPanel(true);
}
function parseExpenseShares(value) { if(value&&typeof value==="object")return value; try{return JSON.parse(String(value||"{}"));}catch(error){return {};} }
function selectedExpenseShareMembers() { return all('input[name="expenseShareMember"]:checked',$("expenseShareMembers")).map(function(input){return input.value;}); }
function syncExpenseSharingFields() {
  if(!expenseSharingEnabled())return;
  const method=$("expenseSplitMethod").value, shared=method!=="PERSONAL";
  $("expenseShareMembers").classList.toggle("hidden",!shared);
  if(shared&&!selectedExpenseShareMembers().length){
    const preferred=[$("expensePaidByMember").value,$("expenseMember").value].filter(function(id,index,list){return id&&id!=="ALL"&&list.indexOf(id)===index;});
    all('input[name="expenseShareMember"]',$("expenseShareMembers")).forEach(function(input,index){input.checked=preferred.indexOf(input.value)>=0||preferred.length<2&&index<2;});
  }
  renderExpenseCustomShares();
  $("expenseCustomShares").classList.toggle("hidden",method!=="CUSTOM");
  updateExpenseShareTotal();
  syncExpenseCostPanel();
}
function renderExpenseCustomShares(seed) {
  const old=seed||{}; all("input[data-share-member]",$("expenseCustomShares")).forEach(function(input){old[input.dataset.shareMember]=input.value;});
  $("expenseCustomShares").innerHTML=selectedExpenseShareMembers().map(function(id){return '<label>'+memberIdentityMarkup(id,true)+'<input type="number" min="0" step="0.01" data-share-member="'+h(id)+'" value="'+h(old[id]||"")+'" placeholder="0.00"></label>';}).join("")+'<p id="expenseShareTotal" class="expense-share-total"></p>';
  all("input[data-share-member]",$("expenseCustomShares")).forEach(function(input){input.addEventListener("input",updateExpenseShareTotal);});
}
function updateExpenseShareTotal() { const output=$("expenseShareTotal"); if(!output)return; const total=all("input[data-share-member]",$("expenseCustomShares")).reduce(function(sum,input){return sum+(Number(input.value)||0);},0),amount=Number($("expenseAmount").value)||0; output.textContent="Custom shares: "+money(total)+" of "+money(amount); output.classList.toggle("invalid",Math.abs(total-amount)>0.01); }
function expenseSharingPayload() {
  if(!expenseSharingEnabled())return {paidByMemberId:$("expensePaidByMember").value,sharedWithIds:"",splitMethod:"PERSONAL",shareAmounts:""};
  const method=$("expenseSplitMethod").value, ids=method==="PERSONAL"?[]:selectedExpenseShareMembers(), shares={};
  if(method==="CUSTOM")all("input[data-share-member]",$("expenseCustomShares")).forEach(function(input){shares[input.dataset.shareMember]=Number(input.value)||0;});
  return {paidByMemberId:$("expensePaidByMember").value,sharedWithIds:ids,splitMethod:method,shareAmounts:shares};
}

function populateSubcategoryOptions(categoryId, inputId, listId, chooseFirst) {
  const values = expenseSubcategoryNames($(categoryId).value, false);
  const selected = chooseFirst || !$(inputId).value ? (values[0] || "General") : $(inputId).value;
  fillExpenseSubcategorySelect($(inputId), $(categoryId).value, selected);
}

function newCategoryConfigId(prefix) { return prefix + "_" + Date.now().toString(36).toUpperCase() + "_" + Math.random().toString(36).slice(2,7).toUpperCase(); }
function categoryDraftById(id) { return state.categoryDraft.find(function (category) { return category.id === id; }); }
function addExpenseCategoryDraft(event) {
  event.preventDefault();
  const name = $("newExpenseCategoryName").value.trim();
  if (!name) return;
  if (state.categoryDraft.some(function (category) { return normalize(category.name) === normalize(name); })) return toast("That expenditure category already exists.", "error");
  state.categoryDraft.push({ id: newCategoryConfigId("CAT"), name: name, active: true, subcategories: [{ id: newCategoryConfigId("SUB"), name: "General", active: true }] });
  $("newExpenseCategoryName").value = "";
  renderExpenseCategoryManager();
  toast("Category created. Choose Save category changes to publish it.", "success");
}
function categoryUsage(categoryName, subcategoryName) {
  const expenses = (state.data.expenses || []).map(normalizeExpense);
  const recurring = state.data.recurringExpenses || [];
  return expenses.concat(recurring).filter(function (item) { return item.category === categoryName && (!subcategoryName || item.subcategory === subcategoryName); }).length;
}
function renderExpenseCategoryManager() {
  const activeCount = state.categoryDraft.filter(function (category) { return category.active !== false; }).length;
  $("expenseCategoryManagerSummary").textContent = plural(state.categoryDraft.length, "category", "categories") + " · " + activeCount + " active";
  $("expenseCategoryManagerList").innerHTML = state.categoryDraft.map(function (category, categoryIndex) {
    const used = categoryUsage(category.name);
    const subcategoryRows = (category.subcategories || []).map(function (subcategory, subcategoryIndex) {
      const subUsed = categoryUsage(category.name, subcategory.name);
      const editKey = category.id + "::" + subcategory.id;
      const editing = state.subcategoryEditIds.has(editKey);
      return '<div class="subcategory-manager-row '+(subcategory.active===false?'archived':'')+' '+(editing?'editing':'')+'" data-category-id="'+h(category.id)+'" data-subcategory-id="'+h(subcategory.id)+'"><span class="subcategory-branch">↳</span><input class="subcategory-name-input" maxlength="60" value="'+h(subcategory.name)+'" aria-label="Subcategory name" '+(editing?'':'readonly')+'><small>'+h(plural(subUsed,"record"))+'</small><div class="category-order-actions"><button type="button" class="tiny-button edit-name-button" data-action="'+(editing?'finish-edit-subcategory':'edit-subcategory')+'" data-category-id="'+h(category.id)+'" data-subcategory-id="'+h(subcategory.id)+'">'+(editing?'✓ Done':'✎ Edit')+'</button><button type="button" class="tiny-button" data-action="move-subcategory-up" data-category-id="'+h(category.id)+'" data-subcategory-id="'+h(subcategory.id)+'" '+(subcategoryIndex===0?'disabled':'')+' aria-label="Move subcategory up">↑</button><button type="button" class="tiny-button" data-action="move-subcategory-down" data-category-id="'+h(category.id)+'" data-subcategory-id="'+h(subcategory.id)+'" '+(subcategoryIndex===category.subcategories.length-1?'disabled':'')+' aria-label="Move subcategory down">↓</button><button type="button" class="tiny-button '+(subcategory.active===false?'restore-button':'archive-button')+'" data-action="toggle-subcategory-active" data-category-id="'+h(category.id)+'" data-subcategory-id="'+h(subcategory.id)+'">'+(subcategory.active===false?'Restore':'Archive')+'</button><button type="button" class="tiny-button delete-choice-button" data-action="delete-subcategory" data-category-id="'+h(category.id)+'" data-subcategory-id="'+h(subcategory.id)+'">Delete</button></div></div>';
    }).join("");
    const editing = state.categoryEditIds.has(category.id);
    return '<article class="category-manager-card '+(category.active===false?'archived':'')+' '+(editing?'editing':'')+'" data-category-id="'+h(category.id)+'"><header><span class="category-drag-index">'+(categoryIndex+1)+'</span><input class="category-name-input" maxlength="60" value="'+h(category.name)+'" aria-label="Category name" '+(editing?'':'readonly')+'><small>'+h(plural(used,"record"))+'</small><div class="category-order-actions"><button type="button" class="tiny-button edit-name-button" data-action="'+(editing?'finish-edit-category':'edit-category')+'" data-category-id="'+h(category.id)+'">'+(editing?'✓ Done':'✎ Edit')+'</button><button type="button" class="tiny-button" data-action="move-category-up" data-category-id="'+h(category.id)+'" '+(categoryIndex===0?'disabled':'')+' aria-label="Move category up">↑</button><button type="button" class="tiny-button" data-action="move-category-down" data-category-id="'+h(category.id)+'" '+(categoryIndex===state.categoryDraft.length-1?'disabled':'')+' aria-label="Move category down">↓</button><button type="button" class="tiny-button '+(category.active===false?'restore-button':'archive-button')+'" data-action="toggle-category-active" data-category-id="'+h(category.id)+'">'+(category.active===false?'Restore':'Archive')+'</button><button type="button" class="tiny-button delete-choice-button" data-action="delete-category" data-category-id="'+h(category.id)+'">Delete</button></div></header><div class="subcategory-manager-list">'+subcategoryRows+'</div><button type="button" class="add-subcategory-button" data-action="add-subcategory" data-category-id="'+h(category.id)+'">＋ Create subcategory</button></article>';
  }).join("");
}
function moveDraftItem(items, id, direction) {
  const index = items.findIndex(function (item) { return item.id === id; });
  const next = index + direction;
  if (index < 0 || next < 0 || next >= items.length) return;
  const item = items.splice(index, 1)[0]; items.splice(next, 0, item);
}
function handleCategoryManagerAction(action, button) {
  const category = categoryDraftById(button.dataset.categoryId);
  if (!category) return;
  if (action === "edit-category") state.categoryEditIds.add(category.id);
  if (action === "finish-edit-category") state.categoryEditIds.delete(category.id);
  if (action === "move-category-up") moveDraftItem(state.categoryDraft, category.id, -1);
  if (action === "move-category-down") moveDraftItem(state.categoryDraft, category.id, 1);
  if (action === "delete-category") {
    const remainingActive = state.categoryDraft.filter(function (item) { return item.id !== category.id && item.active !== false; }).length;
    if (category.active !== false && !remainingActive) return toast("Keep at least one active expenditure category.", "error");
    const usage = categoryUsage(category.name);
    const message = "Delete category “" + category.name + "” from future choices?" + (usage ? " Its " + plural(usage, "historical record") + " will remain unchanged, searchable and printable." : "");
    if (!window.confirm(message)) return;
    state.categoryDraft = state.categoryDraft.filter(function (item) { return item.id !== category.id; });
    state.categoryEditIds.delete(category.id);
    Array.from(state.subcategoryEditIds).forEach(function (key) { if (key.indexOf(category.id + "::") === 0) state.subcategoryEditIds.delete(key); });
    renderExpenseCategoryManager();
    return;
  }
  if (action === "toggle-category-active") {
    if (category.active !== false && state.categoryDraft.filter(function (item) { return item.active !== false; }).length === 1) return toast("Keep at least one active expenditure category.", "error");
    category.active = category.active === false;
    if (category.active && !(category.subcategories || []).some(function (item) { return item.active !== false; }) && category.subcategories[0]) category.subcategories[0].active = true;
  }
  if (action === "add-subcategory") {
    const created = { id: newCategoryConfigId("SUB"), name: "New subcategory", active: true };
    category.subcategories.push(created);
    state.subcategoryEditIds.add(category.id + "::" + created.id);
  }
  const subcategory = (category.subcategories || []).find(function (item) { return item.id === button.dataset.subcategoryId; });
  const editKey = subcategory ? category.id + "::" + subcategory.id : "";
  if (action === "edit-subcategory" && subcategory) state.subcategoryEditIds.add(editKey);
  if (action === "finish-edit-subcategory" && subcategory) state.subcategoryEditIds.delete(editKey);
  if (action === "move-subcategory-up" && subcategory) moveDraftItem(category.subcategories, subcategory.id, -1);
  if (action === "move-subcategory-down" && subcategory) moveDraftItem(category.subcategories, subcategory.id, 1);
  if (action === "delete-subcategory" && subcategory) {
    if (category.subcategories.length === 1) return toast("Every category must keep at least one subcategory.", "error");
    const remainingActive = category.subcategories.filter(function (item) { return item.id !== subcategory.id && item.active !== false; }).length;
    if (category.active !== false && subcategory.active !== false && !remainingActive) return toast("Keep at least one active subcategory inside an active category.", "error");
    const usage = categoryUsage(category.name, subcategory.name);
    const message = "Delete subcategory “" + subcategory.name + "” from future choices?" + (usage ? " Its " + plural(usage, "historical record") + " will remain unchanged, searchable and printable." : "");
    if (!window.confirm(message)) return;
    category.subcategories = category.subcategories.filter(function (item) { return item.id !== subcategory.id; });
    state.subcategoryEditIds.delete(editKey);
  }
  if (action === "toggle-subcategory-active" && subcategory) {
    if (subcategory.active !== false && category.active !== false && category.subcategories.filter(function (item) { return item.active !== false; }).length === 1) return toast("Keep at least one active subcategory inside an active category.", "error");
    subcategory.active = subcategory.active === false;
  }
  renderExpenseCategoryManager();
  if (["add-subcategory","edit-category","edit-subcategory"].indexOf(action) >= 0) {
    const card = all(".category-manager-card", $("expenseCategoryManagerList")).find(function (item) { return item.dataset.categoryId === category.id; });
    let input = null;
    if (card && action === "edit-category") input = card.querySelector(".category-name-input");
    if (card && action === "edit-subcategory") input = card.querySelector('.subcategory-manager-row[data-subcategory-id="'+CSS.escape(subcategory.id)+'"] .subcategory-name-input');
    if (card && action === "add-subcategory") { const inputs = all(".subcategory-name-input", card); input = inputs[inputs.length - 1]; }
    if (input) { input.focus(); input.select(); }
  }
}
async function saveExpenseCategories() {
  const categories = state.categoryDraft.map(function (category) { return { id: category.id, name: String(category.name || "").trim(), active: category.active !== false, subcategories: (category.subcategories || []).map(function (subcategory) { return { id: subcategory.id, name: String(subcategory.name || "").trim(), active: subcategory.active !== false }; }) }; });
  if (categories.some(function (category) { return !category.name || category.subcategories.some(function (subcategory) { return !subcategory.name; }); })) return toast("Every category and subcategory needs a name.", "error");
  const duplicateCategory = categories.some(function (category, index) { return categories.findIndex(function (other) { return normalize(other.name) === normalize(category.name); }) !== index; });
  const duplicateSubcategory = categories.some(function (category) { return category.subcategories.some(function (subcategory, index) { return category.subcategories.findIndex(function (other) { return normalize(other.name) === normalize(subcategory.name); }) !== index; }); });
  if (duplicateCategory || duplicateSubcategory) return toast("Category and subcategory names must be unique.", "error");
  await mutate("saveExpenseCategories", { categories: categories }, "Expenditure categories updated. Matching old records were renamed safely.", "expenseCategoryDialog", "Updating expenditure categories…");
}

function bindForms() {
  $("loginForm").addEventListener("submit", login);
  $("requestOtpButton").addEventListener("click", requestLoginOtp);
  $("verifyOtpButton").addEventListener("click", verifyLoginOtp);
  $("resendOtpButton").addEventListener("click", requestLoginOtp);
  $("cancelOtpButton").addEventListener("click", cancelLoginOtp);
  $("forgotPasswordButton").addEventListener("click", openPasswordReset);
  $("requestPasswordResetOtpButton").addEventListener("click", requestPasswordResetOtp);
  $("completePasswordResetButton").addEventListener("click", completePasswordReset);
  $("cancelPasswordResetButton").addEventListener("click", cancelPasswordReset);
  $("loginOtp").addEventListener("input", function () { this.value = this.value.replace(/\D/g, "").slice(0, 6); });
  $("loginOtp").addEventListener("keydown", function (event) { if (event.key === "Enter") { event.preventDefault(); verifyLoginOtp(); } });
  $("passwordResetOtp").addEventListener("input", function () { this.value = this.value.replace(/\D/g, "").slice(0, 6); });
  $("expenseForm").addEventListener("submit", saveExpense);
  $("recurringExpenseForm").addEventListener("submit", saveRecurringExpense);
  $("majorPlanForm").addEventListener("submit", saveMajorPlan);
  $("bulkExpenseForm").addEventListener("submit", importOldExpenses);
  $("expensePrintForm").addEventListener("submit", printExpenseRange);
  $("viewExpenseReport").addEventListener("click", viewExpenseRange);
  $("incomeForm").addEventListener("submit", saveIncome);
  $("targetForm").addEventListener("submit", saveTarget);
  ["targetStatusFilter","targetSort","targetWorkFilter"].forEach(function(id){$(id).addEventListener("change",renderTargets);});
  $("targetSearch").addEventListener("input",renderTargets);
  all("[data-target-mode]").forEach(button=>button.addEventListener("click",()=>setTargetViewMode(button.dataset.targetMode)));
  $("phaseQuickForm").addEventListener("submit",saveQuickPhase);
  $("projectReviewDialog").addEventListener("click",handleProjectReviewAction);
  $("projectReviewTabs").addEventListener("click",event=>{const b=event.target.closest("[data-review-tab]");if(b)showProjectReviewTab(b.dataset.reviewTab);});
  $("earlierSpendForm").addEventListener("submit",saveEarlierSpending);
  $("earlierSpendForm").addEventListener("input",renderEarlierSpendSummary);
  $("earlierSpendForm").addEventListener("change",renderEarlierSpendSummary);
  $("earlierSpendAdd").addEventListener("click",function(){appendEarlierSpendRow({title:"",status:"PLANNED",progress:0,budget:0,details:""});renderEarlierSpendSummary();});
  $("earlierSpendTemplate").addEventListener("click",function(){const draft=state.earlierSpending;if(!draft||$("earlierSpendRows").children.length)return;(draft.item.category==="Home"?["Foundation & masonry","Roofing","Flooring & tiles","Electrical","Plumbing","Doors & windows","Painting & finishing"].map(title=>({title,status:"PLANNED",budget:0,progress:0,details:""})):targetPhaseTemplate(draft.item.category)).forEach(appendEarlierSpendRow);renderEarlierSpendSummary();});
  $("earlierSpendRows").addEventListener("click",function(e){const b=e.target.closest("[data-remove-earlier]");if(b){b.closest(".earlier-row").remove();renderEarlierSpendSummary();}});
  $("earlierSpendAll").addEventListener("click",function(){$("earlierSpendTotal").value=state.earlierSpending.recorded;renderEarlierSpendSummary();});
  $("phaseQuickStatus").addEventListener("click",function(event){const b=event.target.closest("[data-quick-status]");if(!b)return;const status=b.dataset.quickStatus; $("phaseQuickAuto").checked=false; $("phaseQuickState").value=status;const input=$("phaseQuickPercent");if(status==="PLANNED")input.value=0;else if(status==="COMPLETED")input.value=100;else if(Number(input.value)===100)input.value=0;renderQuickPhasePreview();});
  $("phaseQuickPercent").addEventListener("input",function(){const p=Number($("phaseQuickPercent").value);if(Number.isInteger(p)&&p>=0&&p<=100)$("phaseQuickState").value=p===100?"COMPLETED":p===0&&$("phaseQuickState").value==="PLANNED"?"PLANNED":"IN_PROGRESS";renderQuickPhasePreview();});
  $("phaseQuickAuto").addEventListener("change",renderQuickPhasePreview);
  $("phaseQuickTasks").addEventListener("change",renderQuickPhasePreview);
  $("targetProjectSelect").addEventListener("change",changeTargetProject);
  $("targetJumpGoal").addEventListener("click",function(){jumpTargetEditor("goal");});
  $("targetJumpPhases").addEventListener("click",function(){jumpTargetEditor("phases");});
  $("targetAmount").addEventListener("input",updateTargetPhaseEditorSummary);
  $("targetPlanStatus").addEventListener("change",updateTargetPhaseEditorSummary);
  $("targetPhaseFilters").addEventListener("click",function(event){const b=event.target.closest("[data-phase-filter]");if(b)setTargetPhaseFilter(b.dataset.phaseFilter);});
  $("targetAddPhase").addEventListener("click",function(){const phases=targetEditorPhases();if(phases.length<24){phases.push({title:"",startDate:"",dueDate:"",budget:"",progress:0,status:"PLANNED",details:""});setTargetPhaseFilter("");renderTargetPhaseEditor(phases,phases.length-1);const names=all(".target-phase-name",$("targetMilestoneEditor"));names[names.length-1].focus();}});
  $("targetTemplate").addEventListener("click",function(){if(targetEditorPhases().length)return;renderTargetPhaseEditor(targetPhaseTemplate($("targetCategory").value));});
  $("targetMilestoneEditor").addEventListener("input",function(event){
    const row=event.target.closest(".target-phase-editor-row");if(!row)return;
    const progress=row.querySelector(".target-phase-progress"),status=row.querySelector(".target-phase-state");
    if(event.target===progress&&progress.value!==""){const value=Number(progress.value);if(Number.isInteger(value)&&value>=0&&value<=100)status.value=value===100?"COMPLETED":value===0?"PLANNED":"IN_PROGRESS";}
    updateTargetPhaseEditorSummary();
  });
  $("targetMilestoneEditor").addEventListener("change",function(event){
    if(event.target.matches(".target-project-phase")){event.target.closest(".target-phase-editor-row").dataset.projectPhaseId=event.target.value;updateTargetPhaseEditorSummary();return;}
    if(event.target.matches(".subproject-task-status")){const row=event.target.closest(".target-phase-editor-row"),status=row.querySelector(".target-phase-state"),progress=row.querySelector(".target-phase-progress");if(status.value==="COMPLETED"&&event.target.value!=="COMPLETED"){status.value="IN_PROGRESS";progress.value=99;}updateTargetPhaseEditorSummary();applyTargetPhaseFilter();return;}
    if(!event.target.matches(".target-phase-state"))return;
    const row=event.target.closest(".target-phase-editor-row"),progress=row.querySelector(".target-phase-progress");
    if(event.target.value==="COMPLETED")progress.value=100;else if(event.target.value==="PLANNED")progress.value=0;else if(Number(progress.value)===100)progress.value=0;
    updateTargetPhaseEditorSummary();
    applyTargetPhaseFilter();
  });
  $("targetMilestoneEditor").addEventListener("click",function(event){const button=event.target.closest("button");if(!button)return;const taskEditor=button.closest(".subproject-task-editor");if(taskEditor&&button.hasAttribute("data-task-add")){const list=taskEditor.querySelector(".subproject-task-list");if(list.children.length<12){list.insertAdjacentHTML("beforeend",targetTaskRow({title:"",status:"PLANNED",dueDate:""}));list.lastElementChild.querySelector("input").focus();updateTargetPhaseEditorSummary();}return;}if(taskEditor&&button.hasAttribute("data-task-remove")){button.closest(".subproject-task-row").remove();updateTargetPhaseEditorSummary();return;}const phases=targetEditorPhases();let active=0;if(button.hasAttribute("data-phase-remove")){const index=Number(button.dataset.phaseRemove);if(phases[index]&&phases[index].title&&!window.confirm("Remove this phase from the plan?"))return;phases.splice(index,1);active=Math.min(index,phases.length-1);}else if(button.hasAttribute("data-phase-move")){const index=Number(button.dataset.phaseIndex),next=index+Number(button.dataset.phaseMove);if(next<0||next>=phases.length)return;[phases[index],phases[next]]=[phases[next],phases[index]];active=next;}else return;renderTargetPhaseEditor(phases,active);});
  $("contributionForm").addEventListener("submit", saveContribution);
  $("targetCorrectionForm").addEventListener("submit",saveTargetCorrection);
  $("targetCorrectionAmount").addEventListener("input",renderTargetCorrectionPreview);
  $("dateForm").addEventListener("submit", saveImportantDate);
  $("photoForm").addEventListener("submit", savePhoto);
  $("experienceForm").addEventListener("submit", saveExperience);
  $("diaryForm").addEventListener("submit", saveDiary);
  $("memberForm").addEventListener("submit", saveMember);
  $("memberPasswordLogin").addEventListener("change", syncMemberLoginMethods);
  $("memberPasswordForm").addEventListener("submit", saveAdminMemberPassword);
  $("memberPhotoForm").addEventListener("submit", saveMemberPhoto);
  $("familyPersonForm").addEventListener("submit", saveFamilyPerson);
  $("traditionGuideForm").addEventListener("submit", saveTraditionGuide);
  $("familyTreePrintForm").addEventListener("submit", printFamilyTree);
  $("settingsForm").addEventListener("submit", saveSettings);
  $("saveSmartBudgetSettings").addEventListener("click", saveSmartBudgetSettings);
  $("smartBudgetMonth").addEventListener("change", renderSmartBudgetPlanner);
  $("quickExpenseLinkForm").addEventListener("submit", saveQuickExpenseLink);
  $("quickExpensePayerMode").addEventListener("change", syncQuickExpenseLinkFields);
  $("quickExpenseDefaultCategory").addEventListener("change", syncQuickExpenseLinkSubcategories);
  $("quickExpenseUntilDisabled").addEventListener("change", syncQuickExpenseLinkValidity);
  $("expenseSettlementForm").addEventListener("submit", saveExpenseSettlement);
  $("noticeForm").addEventListener("submit", saveNotification);
  $("createBackupNow").addEventListener("click", createBackupNow);
  $("organizeDriveNow").addEventListener("click", organizeDriveNow);
  $("refreshOdiaCalendarNow").addEventListener("click", refreshOdiaCalendarNow);
  $("addExpenseSettlement").addEventListener("click", function(){openExpenseSettlementDialog();});
  $("memberRole").addEventListener("change", syncMemberAccessRole);
  $("memberPhotoFile").addEventListener("change", previewMemberPhoto);
  $("familyPersonPhotoFile").addEventListener("change", previewFamilyPersonPhoto);
  $("familyPersonLifeStatus").addEventListener("change", syncFamilyPersonLifeStatus);
  $("familyPersonBirthDate").addEventListener("input", syncFamilyPersonCalendarPreviews);
  $("familyPersonDeathDate").addEventListener("input", syncFamilyPersonCalendarPreviews);
  $("traditionGuideSourceType").addEventListener("change", function(){fillTraditionGuideSourceOptions();});
  $("traditionGuideSourceId").addEventListener("change", syncTraditionGuideTitle);
  $("traditionPhotoFile").addEventListener("change", previewTraditionPhoto);
  $("uploadTraditionPhoto").addEventListener("click", uploadTraditionPhoto);
  $("addTraditionGuide").addEventListener("click", function(){openTraditionGuideDialog();});
  $("deleteTraditionGuide").addEventListener("click", deleteTraditionGuide);
  $("removeFamilyPersonPhoto").addEventListener("click", removeFamilyPersonPhoto);
  $("importFamilyAccounts").addEventListener("click", importFamilyAccounts);
  $("openFamilyTreePrint").addEventListener("click", openFamilyTreePrintDialog);
  $("deleteMemberPhoto").addEventListener("click", deleteMemberPhoto);
  $("parentsPortraitFile").addEventListener("change", previewParentsPortrait);
  $("saveParentsPortrait").addEventListener("click", saveParentsPortrait);
  $("removeParentsPortrait").addEventListener("click", deleteParentsPortrait);
  $("importantDatePhotoFile").addEventListener("change", previewImportantDatePhoto);
  $("removeImportantDatePhoto").addEventListener("click", removeImportantDatePhotoPreview);
  $("settingDashboardClockHighlight").addEventListener("input", function (event) { previewDashboardClockHighlight(event.target.value); });
}

function bindFilters() {
  const expenseSearchRender = debounce(renderExpenses, 120), recurringSearchRender=debounce(renderRecurringExpenses,120), incomeSearchRender = debounce(renderIncome, 120), dateSearchRender = debounce(renderDates, 120), photoSearchRender = debounce(renderPhotos, 120), experienceSearchRender = debounce(renderExperiences, 120), diarySearchRender = debounce(renderDiary, 120), familySearchRender = debounce(renderFamilyTree, 120), globalSearchRender = debounce(renderGlobalSearch, 120), odiaFestivalSearchRender=debounce(renderOdiaFestivalYearbook,120);
  ["expenseMonth", "expenseStatusFilter", "expenseMemberFilter", "expensePayerFilter", "expenseCategoryFilter", "expenseSubcategoryFilter", "expenseSendToFilter", "expenseAccountFilter"].forEach(function (id) { $(id).addEventListener("input", renderExpenses); });
  $("expenseSearch").addEventListener("input", expenseSearchRender);
  all("[data-expense-workspace-tab]").forEach(button=>button.addEventListener("click",()=>setExpenseWorkspace(button.dataset.expenseWorkspaceTab)));
  all("[data-expense-scope]").forEach(button=>button.addEventListener("click",()=>setExpenseScope(button.dataset.expenseScope)));
  $("expenseMajorPlanFilter").addEventListener("change",()=>{if($("expenseMajorPlanFilter").value)$("expenseScopeFilter").value="PROJECT";syncExpensePhaseFilter("expenseMajorPlanFilter","expensePhaseFilter");renderExpenses();});
  ["expensePhaseFilter","expenseCostFilter"].forEach(id=>$(id).addEventListener("change",renderExpenses));
  $("expenseAdvancedToggle").addEventListener("click",()=>{const b=$("expenseAdvancedToggle"),expanded=b.getAttribute("aria-expanded")==="true";b.setAttribute("aria-expanded",String(!expanded));b.textContent=expanded?"More filters":"Fewer filters";$("expenseFilterPanel").classList.toggle("advanced-open",!expanded);});
  $("expenseActiveFilters").addEventListener("click",event=>{const b=event.target.closest("[data-clear-expense-filter]");if(!b)return;const key=b.dataset.clearExpenseFilter;if(key==="expenseMonth"){setExpensePeriod(currentMonth());return;}if(!EXPENSE_DETAIL_FILTER_IDS.includes(key))return;$(key).value="";if(key==="expenseScopeFilter"||key==="expenseMajorPlanFilter"){ $("expenseMajorPlanFilter").value="";$("expensePhaseFilter").value="";}renderExpenses();});
  $("expensePrintMajorPlan").addEventListener("change",()=>{if($("expensePrintMajorPlan").value)$("expensePrintScope").value="PROJECT";syncExpensePhaseFilter("expensePrintMajorPlan","expensePrintPhase");});
  $("expensePrintScope").addEventListener("change",()=>{if($("expensePrintScope").value!=="PROJECT"){$("expensePrintMajorPlan").value="";$("expensePrintPhase").value="";}syncExpensePhaseFilter("expensePrintMajorPlan","expensePrintPhase");});
  $("expenseSort").addEventListener("change", renderExpenses);
  $("expenseThisMonth").addEventListener("click", function(){setExpensePeriod(currentMonth());});
  $("expenseAllDates").addEventListener("click", function(){setExpensePeriod("");});
  $("expenseResetFilters").addEventListener("click", resetExpenseFilters);
  $("expenseCompactMode").addEventListener("click", function(){setExpenseMobileMode("compact");});
  $("expenseCardMode").addEventListener("click", function(){setExpenseMobileMode("cards");});
  $("expensePeriodAnalysis").addEventListener("toggle",renderExpensePeriodAnalysis);
  ["expenseAnalysisMode","expenseAnalysisMonth","expenseAnalysisYear"].forEach(function(id){$(id).addEventListener("change",renderExpensePeriodAnalysis);});
  $("printExpenseAnalysis").addEventListener("click",printExpensePeriodAnalysis);
  $("familyFinancialReport").addEventListener("toggle",renderFamilyFinancialReport);
  ["familyReportMode","familyReportMonth","familyReportYear"].forEach(id=>$(id).addEventListener("change",renderFamilyFinancialReport));
  $("familyReportPrint").addEventListener("click",printFamilyFinancialReport);
  $("financeOpenPayments").addEventListener("click",()=>openFinancePayments());
  $("homeActionCentre").addEventListener("click",handleHomeActionClick);
  $("familyReportContent").addEventListener("click",event=>{const button=event.target.closest("[data-finance-payment-filter]");if(button)openFinancePayments(button.dataset.financePaymentFilter);});
  $("majorPlanStatusFilter").addEventListener("input", renderMajorPlans);
  $("recurringStatusFilter").addEventListener("input", renderRecurringExpenses);
  $("recurringSearch").addEventListener("input", recurringSearchRender);
  $("recurringEditAll").addEventListener("click",function(){toggleRecurringEditAll(true);});
  $("recurringCancelAll").addEventListener("click",function(){toggleRecurringEditAll(false);});
  $("recurringSaveAll").addEventListener("click",saveAllRecurringRows);
  $("exportRecurringExpenses").addEventListener("click",function(){exportCsv("family-regular-payments.csv",recurringExportRows(),["active","title","memberName","category","subcategory","frequencyLabel","estimatedAmount","nextDueDate","sentTo","fromAccount","reason","majorPlanName","majorPlanPhaseName"],["Active","Payment","Member","Category","Subcategory","Frequency","Expected amount","Next due","Send to","From account","Reason","Major plan","Phase"]);});
  $("printRecurringExpenses").addEventListener("click",printRecurringExpenses);
  ["incomeMonth", "incomeCategoryFilter", "incomeMemberFilter"].forEach(function (id) { $(id).addEventListener("input", renderIncome); });
  $("incomeSearch").addEventListener("input", incomeSearchRender);
  $("dateTypeFilter").addEventListener("input", renderDates);
  $("dateSearch").addEventListener("input", dateSearchRender);
  $("odiaFestivalYear").addEventListener("input", renderOdiaFestivalYearbook);
  $("odiaFestivalSearch").addEventListener("input", odiaFestivalSearchRender);
  $("photoSearch").addEventListener("input", photoSearchRender);
  $("printMemories").addEventListener("click", openMemoryPrintView);
  $("experienceYear").addEventListener("input", renderExperiences);
  $("experienceSearch").addEventListener("input", experienceSearchRender);
  ["diaryMonth", "diaryWriterFilter"].forEach(function (id) { $(id).addEventListener("input", renderDiary); });
  $("diarySearch").addEventListener("input", diarySearchRender);
  $("familyTreeSearch").addEventListener("input", familySearchRender);
  ["familyTreeStatus","familyTreeBranch","familyTreeLayout"].forEach(function(id){$(id).addEventListener("input",renderFamilyTree);});
  $("globalSearch").addEventListener("input", globalSearchRender);
  $("exportExpenses").addEventListener("click", function () { exportCsv("family-expenditure.csv", filteredExpenses().map(function(item){return Object.assign({},item,{memberName:memberName(expenseMemberId(item)),paidByName:expensePayerName(item),costBorneBy:expenseCostBorneLabel(item),entrySourceName:item.entrySource==="QUICK_LINK"?"Quick link":"Dashboard",majorPlanName:majorPlanName(item.majorPlanId),majorPlanPhaseName:majorPlanPhaseName(item.majorPlanPhaseId)});}), ["amount", "date", "status", "memberName", "paidByName", "costBorneBy", "entrySourceName", "submittedByName", "category", "subcategory", "majorPlanName", "majorPlanPhaseName", "sentTo", "fromAccount", "reason"], ["Amt (Rs.)", "Date", "Status", "Historical beneficiary", "Paid by", "Cost borne by", "Entry source", "Entered by", "Category", "Subcategory", "Major plan", "Phase", "Send to", "From Acct", "Reason"]); });
  $("exportIncome").addEventListener("click", function () { exportCsv("family-income.csv", filteredIncome(), ["date", "source", "category", "receivedByName", "receivingMode", "amount"]); });
  $("printExpenses").addEventListener("click", function () { prepareExpensePrintDialog(); openDialog("expensePrintDialog"); });
  $("printIncome").addEventListener("click", function () { window.print(); });
  $("addPreplannedExpense").addEventListener("click", function () { prepareNewDialog("expenseDialog"); $("expenseEntryType").value = "PREPLANNED"; $("expenseDialogTitle").textContent = "Add preplanned expenditure"; syncExpenseEntryType(); openDialog("expenseDialog"); });
}

function bindExpenseColumnResize() {
  const table = $("expenseTable"), columns = all("col", table), defaults = [360,160,180,190,135,185,230];
  if (!table || !columns.length) return;
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(EXPENSE_COLUMN_WIDTHS_KEY) || "[]"); } catch (error) { saved = []; }
  columns.forEach(function (column,index) { column.style.width = Math.max(50,Math.min(620,Number(saved[index] || defaults[index]))) + "px"; });
  syncExpenseTableWidth();
  all(".column-resizer",table).forEach(function (handle) {
    handle.addEventListener("pointerdown",function (event) {
      event.preventDefault(); event.stopPropagation();
      const index=Number(handle.dataset.expenseColumn),width=parseFloat(columns[index].style.width)||defaults[index];
      handle.setPointerCapture(event.pointerId); handle.classList.add("dragging");
      state.expenseResize={handle:handle,index:index,startX:event.clientX,startWidth:width};
    });
    handle.addEventListener("keydown",function (event) {
      if (event.key!=="ArrowLeft"&&event.key!=="ArrowRight") return;
      event.preventDefault();
      const index=Number(handle.dataset.expenseColumn),current=parseFloat(columns[index].style.width)||defaults[index];
      setExpenseColumnWidth(index,current+(event.key==="ArrowRight"?10:-10));
    });
  });
  window.addEventListener("pointermove",function (event) {
    if (!state.expenseResize) return;
    event.preventDefault();
    setExpenseColumnWidth(state.expenseResize.index,state.expenseResize.startWidth+event.clientX-state.expenseResize.startX,false);
  });
  window.addEventListener("pointerup",finishExpenseColumnResize);
  window.addEventListener("pointercancel",finishExpenseColumnResize);
}

function setExpenseColumnWidth(index,width,save) {
  const columns=all("col",$("expenseTable")); if(!columns[index]) return;
  columns[index].style.width=Math.max(50,Math.min(620,Math.round(width)))+"px";
  syncExpenseTableWidth();
  if(save!==false) saveExpenseColumnWidths();
}
function syncExpenseTableWidth() { const table=$("expenseTable"); if(!table)return; const columns=all("col",table); table.style.width=columns.reduce(function(sum,column){return sum+(parseFloat(column.style.width)||0);},0)+"px"; }
function saveExpenseColumnWidths() { const table=$("expenseTable"); if(!table)return; localStorage.setItem(EXPENSE_COLUMN_WIDTHS_KEY,JSON.stringify(all("col",table).map(function(column){return Math.round(parseFloat(column.style.width)||0);}))); }
function finishExpenseColumnResize() { if(!state.expenseResize)return; state.expenseResize.handle.classList.remove("dragging"); state.expenseResize=null; saveExpenseColumnWidths(); }

function bindActions() {
  $("testSystemConnections").addEventListener("click", testSystemConnections);
  document.addEventListener("click", async function (event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    const id = button.dataset.id;
    if (action === "edit-expense") editExpense(id);
    if (action === "inline-edit-expense") startInlineExpenseEdit(id);
    if (action === "inline-save-expense") await saveInlineExpenseRow(button);
    if (action === "inline-cancel-expense") { state.inlineExpenseId = ""; renderExpenses(); }
    if (action === "mark-planned-paid") openPlannedPayment(id);
    if (action === "delete-expense") confirmDelete("deleteExpense", id, "Delete this expenditure entry?");
    if (action === "pay-recurring-expense") openRecurringPayment(id);
    if (action === "edit-recurring-expense") editRecurringExpense(id);
    if (action === "inline-edit-recurring") startInlineRecurringEdit(id);
    if (action === "inline-save-recurring") await saveInlineRecurringRow(button);
    if (action === "inline-cancel-recurring") { state.inlineRecurringId=""; renderRecurringExpenses(); }
    if (action === "duplicate-recurring-expense") duplicateRecurringExpense(id);
    if (action === "delete-recurring-expense") confirmDelete("deleteRecurringExpense", id, "Remove this regular payment schedule? Past paid expenditure will remain.");
    if (action === "create-target-project") createTargetProject(id);
    if (action === "goal-project-paid") openGoalProjectExpense(id,button.dataset.phase||"");
    if (action === "goal-project-planned") {if(hasModuleAccess("EXPENSES"))openMajorPlanExpense(id,true,button.dataset.phase||"");}
    if (action === "goal-project-ledger") openProjectLedger(id);
    if (action === "open-project-goal" || action === "open-target-card") openFullTargetCard(id);
    if (action === "add-major-plan-expense") openMajorPlanExpense(id, false, button.dataset.phase || "");
    if (action === "add-major-plan-preplanned") openMajorPlanExpense(id, true);
    if (action === "edit-major-plan") { if($("projectReviewDialog").open)$("projectReviewDialog").close();editMajorPlan(id); }
    if (action === "print-major-plan") openMajorPlanReport(id, false);
    if (action === "complete-major-plan") setMajorPlanStatus(id, "COMPLETED", "Complete this major plan? New linked expenditure will be stopped until it is reopened.");
    if (action === "reopen-major-plan" || action === "restore-major-plan") setMajorPlanStatus(id, "ACTIVE", "Reopen this major plan for new expenditure?");
    if (action === "archive-major-plan") setMajorPlanStatus(id, "ARCHIVED", "Archive this completed major plan? Its expenditure and reports will remain saved.");
    if (action === "remove-major-plan-phase") removeMajorPlanPhaseRow(button);
    if (action === "edit-income") editIncome(id);
    if (action === "delete-income") confirmDelete("deleteIncome", id, "Delete this income entry?");
    if (action === "contribute") openContribution(id);
    if (action === "correct-target-amount") openTargetCorrection(id);
    if (action === "add-target-subproject") {editTarget(id,true);if($("targetDialog").open&&$("targetEditId").value===id)$("targetAddPhase").click();}
    if (action === "edit-target") editTarget(id);
    if (action === "link-target-project") {editTarget(id);$("targetProjectSelect").focus();}
    if (action === "allocate-earlier") openEarlierSpending(id);
    if (action === "project-review") openProjectReview(id);
    if (action === "record-work"){
      if(targetAllocationSupported()){openEarlierSpending(id);return;}
      editTarget(id,true);
      if($("targetDialog").open&&$("targetEditId").value===id&&!targetEditorPhases().length){
        renderTargetPhaseEditor([{title:"",status:"PLANNED",details:""}]);
        const first=$("targetMilestoneEditor").querySelector(".phase-spent");
        first.value=Number(state.data.targets.find(x=>x.id===id).currentAmount)||"";
        updateTargetPhaseEditorSummary();
      }
    }
    if (action === "plan-target") editTarget(id,true);
    if (action === "edit-target-phase") editTarget(id,true,Number(button.dataset.phaseIndex));
    if (action === "quick-phase-progress") openQuickPhase(id,Number(button.dataset.phaseIndex),button.dataset.quickStart==="true");
    if (action === "delete-target") { const item=state.data.targets.find(function(x){return x.id===id;}); if(item&&mayDelete(item)) confirmDelete("deleteTarget", id, "Permanently delete this target and its contribution history?"); }
    if (action === "edit-date") editImportantDate(id);
    if (action === "delete-date") confirmDelete("deleteImportantDate", id, "Delete this reminder?");
    if (action === "manage-odia-mappings") openOdiaMappingDialog(id);
    if (action === "open-tradition-guide") openTraditionGuideDialog({guideId:button.dataset.guideId||"",sourceType:button.dataset.sourceType||"",sourceId:button.dataset.sourceId||"",sourceKey:button.dataset.sourceKey||""});
    if (action === "view-tradition-photo") viewTraditionPhoto(id);
    if (action === "delete-tradition-photo") deleteTraditionPhoto(id);
    if (action === "feature-tradition-photo") featureTraditionPhoto(id);
    if (action === "delete-odia-mapping") deleteOdiaReminderMapping(id);
    if (action === "view-photo") viewPhoto(id);
    if (action === "delete-photo") { event.stopPropagation(); confirmDelete("deletePhoto", id, "Delete this shared photo from Google Drive?"); }
    if (action === "edit-experience") editExperience(id);
    if (action === "delete-experience") confirmDelete("deleteExperience", id, "Delete this experience?");
    if (action === "edit-diary") editDiary(id);
    if (action === "delete-diary") confirmDelete("deleteDiary", id, "Delete this diary entry?");
    if (action === "edit-member") editMember(id);
    if (action === "set-password") openMemberPasswordDialog(id);
    if (action === "manage-member-photo") openMemberPhotoDialog(id);
    if (action === "edit-quick-expense-link") editQuickExpenseLink(id);
    if (action === "copy-quick-expense-link") copyQuickExpenseLink(id);
    if (action === "toggle-quick-expense-link") toggleQuickExpenseLink(id, button.dataset.active === "true");
    if (action === "regenerate-quick-expense-link") regenerateQuickExpenseLink(id);
    if (action === "edit-family-person") editFamilyPerson(id);
    if (action === "delete-family-person") confirmDelete("deleteFamilyPerson", id, "Delete this person from the family tree? Photos saved only for this record will be moved to Trash.");
    if (action === "filter-expense-member") { $("expenseMemberFilter").value=id; renderExpenses(); scrollToExpenseRecords(); }
    if (action === "filter-expense-payer") { $("expensePayerFilter").value=id; renderExpenses(); scrollToExpenseRecords(); }
    if (action === "quick-filter-expense-payer") { $("expensePayerFilter").value=id||""; renderExpenses(); }
    if (action === "quick-filter-expense-member") { $("expenseMemberFilter").value=id||""; renderExpenses(); }
    if (action === "filter-expense-category") { $("expenseCategoryFilter").value=button.dataset.category||""; renderExpenses(); scrollToExpenseRecords(); }
    if (action === "toggle-expense-section") toggleExpenseSection(button);
    if (action === "open-expense-settlement") openExpenseSettlementDialog(button.dataset.from,button.dataset.to,button.dataset.amount);
    if (action === "delete-expense-settlement") confirmDelete("deleteSettlement", id, "Remove this settlement record? The shared-expense balance will be recalculated.");
    if (action === "edit-notification") openNotificationDialog(id);
    if (action === "hide-notification") setNotificationHidden(id,true);
    if (action === "restore-notification") setNotificationHidden(id,false);
    if (["edit-category","finish-edit-category","delete-category","move-category-up","move-category-down","toggle-category-active","add-subcategory","edit-subcategory","finish-edit-subcategory","delete-subcategory","move-subcategory-up","move-subcategory-down","toggle-subcategory-active"].indexOf(action) >= 0) handleCategoryManagerAction(action, button);
  });
  document.addEventListener("input", function (event) {
    const categoryCard = event.target.closest(".category-manager-card");
    if (!categoryCard) return;
    const category = categoryDraftById(categoryCard.dataset.categoryId); if (!category) return;
    if (event.target.classList.contains("category-name-input")) category.name = event.target.value;
    if (event.target.classList.contains("subcategory-name-input")) {
      const row = event.target.closest(".subcategory-manager-row");
      const subcategory = (category.subcategories || []).find(function (item) { return item.id === row.dataset.subcategoryId; });
      if (subcategory) subcategory.name = event.target.value;
    }
  });
  document.addEventListener("change", function (event) {
    const row = event.target.closest("tr");
    if (event.target.classList.contains("inline-expense-category")) {
      const subcategory = row && row.querySelector(".inline-expense-subcategory");
      if (subcategory) subcategory.innerHTML = expenseSubcategoryOptions(event.target.value, "", false);
    }
    if (event.target.classList.contains("inline-expense-major-plan")) {
      const phase = row && row.querySelector(".inline-expense-major-plan-phase");
      if (phase) { phase.innerHTML=majorPlanPhaseOptions(event.target.value,"",false); phase.disabled=!event.target.value; }
    }
    if (event.target.classList.contains("inline-recurring-category")) {
      const subcategory=row&&row.querySelector(".inline-recurring-subcategory");
      if(subcategory)subcategory.innerHTML=expenseSubcategoryOptions(event.target.value,"",false);
    }
    if (event.target.classList.contains("inline-recurring-frequency")) {
      const custom=row&&row.querySelector(".recurring-custom-row");
      if(custom)custom.classList.toggle("hidden",event.target.value!=="CUSTOM");
    }
    if (event.target.classList.contains("inline-recurring-major-plan")) {
      const phase=row&&row.querySelector(".inline-recurring-major-plan-phase");
      if(phase){phase.innerHTML=majorPlanPhaseOptions(event.target.value,"",true);phase.disabled=!event.target.value;}
    }
  });
}

const NOTICE_TITLE_PREFIX="[MFNOTICE1] ";
const NOTICE_COLOURS=["pink","blue","green","yellow","purple","orange"];
function canUseNotifications() { return !!state.data&&(hasModuleAccess("DATES")||hasModuleAccess("TARGETS")); }
function canManageNotifications() { return canUseNotifications()&&(isAdmin()||hasModuleAccess("STICKY_WRITE")); }
function notificationRecords(data,access,today) {
  if(!data||!(access.dates||access.targets))return [];
  return (data.stickyNotes||[]).filter(note=>note&&typeof note.title==="string"&&note.title.startsWith(NOTICE_TITLE_PREFIX)&&((note.noteType==="REMINDER"&&access.dates)||(note.noteType==="TARGET"&&access.targets))).map(note=>{
    const until=expenseAnalysisDate(note.dueDate),completed=String(note.status||"").toUpperCase()==="COMPLETED",expired=!!until&&until<today;
    const title=note.title.slice(NOTICE_TITLE_PREFIX.length).trim();
    return {id:String(note.id||""),title,body:note.body===title?"":String(note.body||""),color:NOTICE_COLOURS.includes(note.color)?note.color:"blue",scope:note.noteType,until,completed,expired,visible:!completed&&!expired,createdAt:String(note.createdAt||""),updatedAt:String(note.updatedAt||"")};
  }).filter(note=>note.id&&note.title).sort((a,b)=>(b.updatedAt||b.createdAt).localeCompare(a.updatedAt||a.createdAt)||b.id.localeCompare(a.id));
}
function getNotificationRecords() {
  if(!canUseNotifications())return [];
  return notificationRecords(state.data,{dates:hasModuleAccess("DATES"),targets:hasModuleAccess("TARGETS")},todayIso());
}
function notificationMarkup(note,manage=false) {
  const status=note.completed?"Hidden":note.expired?"Expired":"";
  return '<article class="notice-line notice-'+h(note.color)+'" data-notice-id="'+h(note.id)+'"><div class="notice-copy"><div class="notice-title-row"><strong>'+h(note.title)+'</strong>'+(status?'<span class="notice-meta">'+status+'</span>':"")+'</div>'+(note.body?'<p>'+h(note.body)+'</p>':"")+(note.until?'<small class="notice-meta">Through '+h(formatEnglishDate(note.until))+'</small>':"")+'</div>'+(manage?'<div class="notice-actions">'+(note.completed?'<button type="button" data-action="restore-notification" data-id="'+h(note.id)+'">Restore</button>':'<button type="button" data-action="edit-notification" data-id="'+h(note.id)+'" aria-label="Edit '+h(note.title)+'">Edit</button><button type="button" data-action="hide-notification" data-id="'+h(note.id)+'" aria-label="Hide '+h(note.title)+'">Hide</button>')+'</div>':"")+'</article>';
}
function renderNotifications() {
  const panel=$("familyNoticeboard"),list=$("noticeList"),history=$("noticeHistory"),historyList=$("noticeHistoryList"),manage=canManageNotifications(),records=getNotificationRecords(),active=records.filter(x=>x.visible),hidden=manage?records.filter(x=>!x.visible):[];
  panel.classList.toggle("hidden",!active.length&&!manage);
  $("noticeAdd").classList.toggle("hidden",!manage);
  renderQuickAddControls();
  list.innerHTML=active.length?active.map(note=>notificationMarkup(note,manage)).join(""):(manage?'<p class="notice-empty">No active notifications.</p>':"");
  history.classList.toggle("hidden",!hidden.length);
  if(!manage||!hidden.length)history.open=false;
  $("noticeHistoryCount").textContent=hidden.length?"("+hidden.length+")":"";
  historyList.innerHTML=hidden.map(note=>notificationMarkup(note,true)).join("");
  if(!manage&&$("noticeDialog").open)$("noticeDialog").close();
}
function bindNotifications() {
  $("noticeAdd").addEventListener("click",()=>openNotificationDialog(""));
  $("noticeAdminOpen").addEventListener("click",()=>{if(!canManageNotifications())return;goTo("home");$("familyNoticeboard").scrollIntoView({block:"start",behavior:prefersReducedMotion()?"auto":"smooth"});});
  $("noticeForm").addEventListener("input",renderNoticePreview);
}
function renderNoticePreview() {
  const selected=document.querySelector('input[name="noticeColor"]:checked'),colour=selected&&NOTICE_COLOURS.includes(selected.value)?selected.value:"blue",title=$("noticeTitle").value.trim(),body=$("noticeBody").value.trim();
  const preview=$("noticePreview");preview.className="notice-line notice-"+colour;
  preview.innerHTML='<div class="notice-copy"><strong>'+h(title||"Notification heading")+'</strong>'+(body?'<p>'+h(body)+'</p>':"")+'</div>';
}
function openNotificationDialog(id) {
  if(!canManageNotifications())return toast("Your administrator has not enabled notification management for your account.","error");
  const record=id?getNotificationRecords().find(note=>note.id===id&&!note.completed):null;
  if(id&&!record)return;
  $("noticeForm").reset();$("noticeId").value=id||"";
  const scope=$("noticeScope");
  all("option",scope).forEach(option=>{const allowed=option.value==="REMINDER"?hasModuleAccess("DATES"):hasModuleAccess("TARGETS");option.disabled=!allowed;option.hidden=!allowed;});
  scope.value=record?record.scope:hasModuleAccess("DATES")?"REMINDER":"TARGET";
  $("noticeTitle").value=record?record.title:"";$("noticeBody").value=record?record.body:"";$("noticeUntil").value=record?record.until:"";
  const colour=record?record.color:"pink";document.querySelector('input[name="noticeColor"][value="'+colour+'"]').checked=true;
  $("noticeDialogTitle").textContent=record?"Edit notification":"Add notification";
  renderNoticePreview();openDialog("noticeDialog");
}
async function saveNotification(event) {
  event.preventDefault();
  if(!canManageNotifications())return toast("You cannot manage notifications.","error");
  const id=$("noticeId").value,record=id?getNotificationRecords().find(note=>note.id===id&&!note.completed):null;
  if(id&&!record)return toast("That notification is no longer available.","error");
  const title=$("noticeTitle").value.trim(),body=$("noticeBody").value.trim(),scope=$("noticeScope").value,until=$("noticeUntil").value,selected=document.querySelector('input[name="noticeColor"]:checked');
  if(!title||title.length>88||body.length>2000)return toast("Enter a heading of up to 88 characters and a message of up to 2000 characters.","error");
  if(!((scope==="REMINDER"&&hasModuleAccess("DATES"))||(scope==="TARGET"&&hasModuleAccess("TARGETS"))))return toast("Select a permitted audience.","error");
  if(until&&(!expenseAnalysisDate(until)||until<todayIso()))return toast("Choose today or a future expiry date, or clear the date.","error");
  const payload={id,noteType:scope,title:NOTICE_TITLE_PREFIX+title,body:body||title,dueDate:until,color:selected&&NOTICE_COLOURS.includes(selected.value)?selected.value:"blue"};
  if(!id)Object.assign(payload,{positionX:24,positionY:24,width:280,height:220,collapsed:false,pinned:false});
  await mutate(id?"updateStickyNote":"createStickyNote",payload,id?"Notification updated.":"Notification published.","noticeDialog");
}
async function setNotificationHidden(id,hide) {
  if(!canManageNotifications())return;
  const record=getNotificationRecords().find(note=>note.id===id);if(!record||(hide&&record.completed)||(!hide&&!record.completed))return;
  if(!hide&&record.expired){const result=await mutate("restoreStickyNote",{id},"Notification restored to expired history. Edit its expiry date to publish it again.");if(result)renderNotifications();return;}
  await mutate(hide?"completeStickyNote":"restoreStickyNote",{id},hide?"Notification hidden.":"Notification restored.");
}

async function login(event) {
  event.preventDefault();
  if (!CONFIG.API_URL || CONFIG.API_URL === PLACEHOLDER_URL) return toast("Paste the Apps Script Web App URL in config.js first.", "error");
  showLoading("Signing you in…");
  try {
    const identifier = $("loginUsername").value.trim();
    const result = await api("login", { mobileSession: mobileLogin(), identifier: identifier, password: $("loginPassword").value });
    completeLogin(result, identifier);
  } catch (error) { toast(error.message, "error"); }
  finally { hideLoading(); }
}
async function requestLoginOtp() {
  if (!CONFIG.API_URL || CONFIG.API_URL === PLACEHOLDER_URL) return toast("Paste the Apps Script Web App URL in config.js first.", "error");
  const identifier = $("loginUsername").value.trim();
  const channel = "EMAIL";
  if (!identifier) { $("loginUsername").focus(); return toast("Enter your username, registered email or mobile number first.", "error"); }
  showLoading("Sending your secure OTP…");
  try {
    const result = await api("requestLoginOtp", { identifier: identifier, channel: channel });
    state.otpIdentifier = identifier;
    state.otpChannel = channel;
    $("otpLoginPanel").classList.remove("hidden");
    $("loginOtp").value = "";
    $("otpDeliveryHint").textContent = (result && result.message) || "If eligible, the OTP has been sent to your registered email address.";
    $("loginOtp").focus();
    toast("Check your registered email for the OTP.", "success");
  } catch (error) { toast(error.message, "error"); }
  finally { hideLoading(); }
}
async function verifyLoginOtp() {
  const identifier = state.otpIdentifier || $("loginUsername").value.trim();
  const code = $("loginOtp").value.replace(/\D/g, "");
  if (!identifier || code.length !== 6) return toast("Enter the 6-digit OTP you received.", "error");
  showLoading("Verifying your OTP…");
  try {
    const result = await api("verifyLoginOtp", { mobileSession: mobileLogin(), identifier: identifier, code: code, channel: state.otpChannel || $("loginOtpChannel").value });
    completeLogin(result, identifier);
  } catch (error) { toast(error.message, "error"); }
  finally { hideLoading(); }
}
function cancelLoginOtp() {
  state.otpIdentifier = "";
  $("loginOtp").value = "";
  $("otpLoginPanel").classList.add("hidden");
  $("loginPassword").focus();
}
function openPasswordReset() {
  cancelLoginOtp();
  $("passwordResetPanel").classList.remove("hidden");
  $("passwordResetFields").classList.add("hidden");
  $("passwordResetOtp").value="";$("passwordResetNew").value="";$("passwordResetConfirm").value="";
  $("loginUsername").focus();
}
function cancelPasswordReset() {
  state.passwordResetIdentifier="";
  $("passwordResetPanel").classList.add("hidden");
  $("passwordResetFields").classList.add("hidden");
  $("loginPassword").focus();
}
async function requestPasswordResetOtp() {
  if (!CONFIG.API_URL || CONFIG.API_URL === PLACEHOLDER_URL) return toast("Paste the Apps Script Web App URL in config.js first.", "error");
  const identifier=$("loginUsername").value.trim(),channel="EMAIL";
  if(!identifier){$("loginUsername").focus();return toast("Enter your username, registered email or mobile number first.","error");}
  showLoading("Sending password-reset OTP…");
  try{const result=await api("requestPasswordResetOtp",{identifier:identifier,channel:channel});state.passwordResetIdentifier=identifier;$("passwordResetFields").classList.remove("hidden");toast((result&&result.message)||"If eligible, the reset OTP has been sent.","success");$("passwordResetOtp").focus();}
  catch(error){toast(error.message,"error");}finally{hideLoading();}
}
async function completePasswordReset() {
  const identifier=state.passwordResetIdentifier||$("loginUsername").value.trim(),channel="EMAIL",code=$("passwordResetOtp").value.replace(/\D/g,""),password=$("passwordResetNew").value,confirm=$("passwordResetConfirm").value;
  if(code.length!==6)return toast("Enter the 6-digit password-reset OTP.","error");
  if(password.length<8||password.length>64||!/[A-Za-z]/.test(password)||!/[0-9]/.test(password))return toast("Password must contain 8–64 characters with at least one letter and one number.","error");
  if(password!==confirm)return toast("The two new passwords do not match.","error");
  showLoading("Updating your password securely…");
  try{const result=await api("resetPasswordWithOtp",{identifier:identifier,channel:channel,code:code,newPassword:password});cancelPasswordReset();$("loginPassword").value="";toast((result&&result.message)||"Password updated. Sign in with the new password.","success");}
  catch(error){toast(error.message,"error");}finally{hideLoading();}
}
function completeLogin(result, identifier) {
  if ($("rememberUsername").checked) localStorage.setItem(SAVED_USERNAME_KEY, identifier); else localStorage.removeItem(SAVED_USERNAME_KEY);
  state.token = result.token;
  state.sessionSource="";state.sessionLastActivity=0;
  state.data = normalizeBootstrapData(result.bootstrap);
  noteDataSync();
  persistSessionActivity(Date.now(),true);
  state.lastKeepAliveAt = Date.now();
  state.otpIdentifier = "";
  state.passwordResetIdentifier = "";
  $("loginForm").reset();
  $("otpLoginPanel").classList.add("hidden");
  $("passwordResetPanel").classList.add("hidden");
  showApp();
}
async function logout() {
  const token = state.token;
  clearLocalSession(); showLogin();
  try { if (token) sendLogoutBeacon(token); } catch (e) { /* local logout still succeeds */ }
}

// Shared responsibility defaults travel with the existing server-backed major-plan
// notes field. No financial record is derived until an expense is explicitly saved.
// The marker is deliberately visible in legacy editors; never truncate notes.
const PROJECT_COST_MARKER="\n[MF-COST1] ";
function readProjectCostNotes(notes) {
  const raw=String(notes||""),mark=raw.lastIndexOf(PROJECT_COST_MARKER);
  // Server trim() may remove the leading newline for a metadata-only note.
  const start=raw.startsWith("[MF-COST1] ")?0:mark;
  if(start<0)return {notes:raw,rule:["NONE"],phases:[],invalid:false};
  const policyStart=start===0&&raw.startsWith("[MF-COST1] ")?11:start+PROJECT_COST_MARKER.length;
  try{
    const data=JSON.parse(raw.slice(policyStart));
    if(!data||data.v!==1||!Array.isArray(data.p)||!Array.isArray(data.r)||data.r.some(row=>!Array.isArray(row)||row.length!==2||typeof row[0]!=="string"||!Array.isArray(row[1]))||new Set(data.r.map(row=>row[0])).size!==data.r.length)throw Error();
    [data.p,...data.r.map(row=>row[1])].forEach(rule=>validateProjectCostRule(rule,Array.isArray(rule[1])?rule[1]:[],false));
    if(data.r.some(row=>!/^([in]):.+$/.test(row[0])))throw Error();
    return {notes:raw.slice(0,start),rule:data.p,phases:data.r,invalid:false};
  }catch(_){return {notes:raw,rule:["NONE"],phases:[],invalid:true};}
}
function encodeProjectCostNotes(notes,rule,phases) {
  const plain=String(notes||"").trim();
  if(plain.includes("[MF-COST1]"))throw new Error("The project contains an invalid cost-sharing marker. Restore the original notes before editing the arrangement.");
  const rows=phases.filter(row=>row[1][0]!=="INHERIT");
  const encoded=(rule[0]==="NONE"&&!rows.length)?plain:plain+PROJECT_COST_MARKER+JSON.stringify({v:1,p:rule,r:rows});
  if(encoded.trim().length>1000)throw new Error("Project notes and sharing rules exceed the current 1,000-character storage limit. Shorten the notes or use fewer custom rules; nothing has been saved.");
  return encoded.trim();
}
function validateProjectCostRule(rule,memberIds,inherit) {
  if(!Array.isArray(rule)||!rule.length)throw new Error("Invalid cost arrangement.");
  const mode=rule[0],ids=Array.isArray(rule[1])?rule[1]:[];
  if(mode==="NONE"||(inherit&&mode==="INHERIT"))return [mode];
  if(!["SINGLE","EQUAL","CUSTOM"].includes(mode)||!ids.length||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=="string"||!memberIds.includes(id)))throw new Error("Select valid active family members for the cost arrangement.");
  if((mode==="SINGLE"&&ids.length!==1)||(mode!=="SINGLE"&&ids.length<2))throw new Error(mode==="SINGLE"?"Select exactly one member.":"Select at least two members.");
  if(mode!=="CUSTOM")return [mode,ids.slice()];
  const weights=rule[2];
  if(!Array.isArray(weights)||weights.length!==ids.length||weights.some(n=>!Number.isInteger(n)||n<=0)||weights.reduce((a,b)=>a+b,0)!==10000)throw new Error("Enter positive cost percentages totalling exactly 100%.");
  return [mode,ids.slice(),weights.slice()];
}
function projectRuleMemberIds() { return ((state.data||{}).members||[]).filter(m=>m.active!==false&&String(m.active).toUpperCase()!=="FALSE").map(m=>m.id); }
function projectPhaseRuleKey(phase) {return phase.id?"i:"+phase.id:"n:"+String(phase.name||"").trim();}
function phaseCostOverride(meta,phase) {
  if(!phase)return null;
  const byId=meta.phases.find(x=>x[0]==="i:"+phase.id);
  const byName=meta.phases.find(x=>x[0]==="n:"+phase.name);
  return (byId||byName||[])[1]||null;
}
function resolveProjectCostRule(plan,phase,allPhases,memberIds) {
  if(!plan)return {rule:["NONE"],source:"No project"};
  const meta=readProjectCostNotes(plan.notes);
  try{
    if(meta.invalid)throw new Error("Project sharing settings need review.");
    // A removed/renamed phase created with no ID must be reviewed; never silently
    // apply its arrangement to an unrelated phase.
    if(meta.phases.some(([key])=>!allPhases.some(p=>key==="i:"+p.id||key==="n:"+p.name)))throw new Error("A sub-project sharing rule no longer matches a phase. Ask the administrator to review this project.");
    const override=phaseCostOverride(meta,phase),rule=validateProjectCostRule(override||meta.rule,memberIds,false);
    return {rule,source:override?"Sub-project arrangement":"Project arrangement"};
  }catch(error){return {rule:["NONE"],source:"Review required",error:error.message};}
}
function costRuleLabel(rule) {
  if(!rule||rule[0]==="NONE")return "No automatic split";
  if(rule[0]==="INHERIT")return "Inherit project";
  return (rule[1]||[]).map((id,i)=>memberName(id)+(rule[0]==="CUSTOM"?" "+(rule[2][i]/100)+"%":"")).join(" · ")+(rule[0]==="EQUAL"?" · equal":"");
}
// Integer paise + largest-remainder allocation: each cent is counted exactly once.
function allocateCostCents(total,rule) {
  total=Math.round(Number(total));
  if(!Number.isSafeInteger(total)||total<0||!rule||rule[0]==="NONE"||rule[0]==="INHERIT")return {};
  const ids=rule[1],weights=rule[0]==="CUSTOM"?rule[2]:ids.map(()=>1),sum=weights.reduce((a,b)=>a+b,0);
  const entries=ids.map((id,i)=>{const exact=total*weights[i]/sum;return {id,i,value:Math.floor(exact),fraction:exact-Math.floor(exact)};});
  let leftover=total-entries.reduce((a,b)=>a+b.value,0);
  entries.slice().sort((a,b)=>b.fraction-a.fraction||a.i-b.i).forEach(row=>{if(leftover>0){row.value++;leftover--;}});
  return Object.fromEntries(entries.map(row=>[row.id,row.value]));
}
function projectCostPayload(rule,payer,amount) {
  const cents=Math.round(Number(amount)*100);
  if(!Number.isSafeInteger(cents)||cents<=0)throw new Error("Enter the expense amount first.");
  if(rule[0]==="NONE"||(rule[0]==="SINGLE"&&rule[1][0]===payer))return {paidByMemberId:payer,splitMethod:"PERSONAL",sharedWithIds:"",shareAmounts:""};
  const shares=allocateCostCents(cents,rule);
  // The existing backend requires >=2 IDs for a split. A different single
  // responsible member owes 100%; the payer is included with an explicit zero.
  if(Object.keys(shares).length===1)shares[payer]=0;
  return {paidByMemberId:payer,splitMethod:"CUSTOM",sharedWithIds:Object.keys(shares),shareAmounts:Object.fromEntries(Object.entries(shares).map(([id,n])=>[id,n/100]))};
}
function renderProjectCostRuleEditor(container,rule,inherit) {
  const current=rule||[inherit?"INHERIT":"NONE"],members=((state.data||{}).members||[]).filter(m=>projectRuleMemberIds().includes(m.id)),ids=current[1]||[],weights=current[2]||[];
  // Retain unknown previously configured IDs for explicit review, not reassignment.
  const missing=ids.filter(id=>!members.some(m=>m.id===id));
  const options=(inherit?[["INHERIT","Inherit project arrangement"]]:[]).concat([["NONE","No automatic split"],["SINGLE","One member bears 100%"],["EQUAL","Selected members · equal shares"],["CUSTOM","Selected members · custom percentages"]]);
  container.innerHTML='<label class="cost-rule-select">Arrangement<select class="cost-rule-mode">'+options.map(([value,label])=>'<option value="'+value+'"'+(current[0]===value?" selected":"")+'>'+h(label)+'</option>').join("")+'</select></label><div class="cost-rule-members"><button type="button" class="tiny-button cost-select-all">Select all active members</button><div class="cost-rule-member-list">'+members.concat(missing.map(id=>({id,name:memberName(id)+" (unavailable)"}))).map(m=>'<div class="cost-rule-member"><label><input type="checkbox" data-cost-id="'+h(m.id)+'"'+(ids.includes(m.id)?" checked":"")+'> '+h(m.name)+'</label><label class="cost-rule-percent"><input type="number" min="0.01" max="100" step="0.01" aria-label="'+h(m.name)+' percentage" value="'+h(ids.includes(m.id)&&weights[ids.indexOf(m.id)]!==undefined?weights[ids.indexOf(m.id)]/100:"")+'"><span>%</span></label></div>').join("")+'</div><small class="cost-rule-total"></small></div>';
  const sync=()=>{
    const mode=container.querySelector(".cost-rule-mode").value,boxes=all("[data-cost-id]",container);
    container.querySelector(".cost-rule-members").classList.toggle("hidden",["NONE","INHERIT"].includes(mode));
    container.querySelector(".cost-select-all").classList.toggle("hidden",mode==="SINGLE");
    boxes.forEach(box=>{const pct=box.closest(".cost-rule-member").querySelector(".cost-rule-percent");pct.classList.toggle("hidden",mode!=="CUSTOM"||!box.checked);});
    const sum=boxes.filter(x=>x.checked).reduce((n,x)=>n+Math.round(Number(x.closest(".cost-rule-member").querySelector("input[type=number]").value||0)*100),0);
    container.querySelector(".cost-rule-total").textContent=mode==="CUSTOM"?"Total "+(sum/100).toFixed(2)+"% · must equal 100%":boxes.filter(x=>x.checked).length+" selected";
  };
  container.addEventListener("change",event=>{if(event.target.matches("[data-cost-id]")&&event.target.checked&&container.querySelector(".cost-rule-mode").value==="SINGLE")all("[data-cost-id]",container).filter(x=>x!==event.target).forEach(x=>x.checked=false);sync();});
  container.addEventListener("input",sync);
  container.querySelector(".cost-select-all").addEventListener("click",()=>{all("[data-cost-id]",container).forEach(x=>x.checked=projectRuleMemberIds().includes(x.dataset.costId));sync();});
  sync();
}
function collectProjectCostRule(container,inherit) {
  const mode=container.querySelector(".cost-rule-mode").value;
  const selected=all("[data-cost-id]:checked",container),ids=selected.map(x=>x.dataset.costId);
  return validateProjectCostRule([mode,ids,selected.map(x=>Math.round(Number(x.closest(".cost-rule-member").querySelector("input[type=number]").value)*100))],projectRuleMemberIds(),inherit);
}
function setupProjectCostEditor(plan) {
  const meta=readProjectCostNotes(plan&&plan.notes);
  // Replace the root node to avoid retaining listeners between dialog openings.
  const old=$("majorPlanCostRule"),fresh=old.cloneNode(false);old.replaceWith(fresh);
  renderProjectCostRuleEditor(fresh,meta.rule,false);
  const unmatched=!!plan&&meta.phases.some(([key])=>!majorPlanPhases(plan.id,true).some(p=>key==="i:"+p.id||key==="n:"+p.name));fresh.dataset.unmatched=String(unmatched);
  $("majorPlanCostNotice").textContent=unmatched?"Some old sub-project defaults no longer match a phase. Review each sharing rule; saving will remove unmatched defaults without changing recorded expenses.":meta.invalid?"Invalid existing cost metadata — review notes before saving.":expenseSharingEnabled()?"Defaults apply only to new expenses; individual payments can override them.":"Enable expense sharing in Admin → Family settings to use arrangements that create a balance between members.";
  return meta;
}
function currentExpenseCostRule() {
  const plan=majorPlanById($("expenseMajorPlan").value),phase=majorPlanPhaseById($("expenseMajorPlanPhase").value);
  return resolveProjectCostRule(plan,phase,plan?majorPlanPhases(plan.id,true):[],projectRuleMemberIds());
}
function syncExpenseCostPanel(reset) {
  if(!state.data||!$("expenseCostPanel"))return;
  const form=$("expenseForm"),key=$("expenseMajorPlan").value+"|"+$("expenseMajorPlanPhase").value;
  const arrangement=currentExpenseCostRule(),hasProject=!!$("expenseMajorPlan").value;
  const existing=!!($("expenseId").value||$("expenseMarkPaidId").value);
  const visible=hasProject&&(arrangement.rule[0]!=="NONE"||arrangement.error);
  if(reset===true||form.dataset.costKey!==key){form.dataset.costKey=key;$("expenseUseRule").checked=!!visible&&!existing;}
  $("expenseUseRuleLabel").classList.toggle("hidden",!visible);
  const use=visible&&$("expenseUseRule").checked;
  $("expenseSharingFieldset").classList.toggle("hidden",!expenseSharingEnabled()||use);
  $("expenseSharingShortcut").classList.toggle("hidden",!expenseSharingEnabled()||use);
  const summary=$("expenseCostSummary"),preview=$("expenseCostPreview"),warning=$("expenseCostWarning");
  preview.replaceChildren();warning.classList.add("hidden");warning.textContent="";
  if(use){
    summary.textContent=arrangement.source+" · "+costRuleLabel(arrangement.rule);
    if(arrangement.error){warning.textContent=arrangement.error;warning.classList.remove("hidden");return;}
    if(!expenseSharingEnabled()&&!(arrangement.rule[0]==="SINGLE"&&arrangement.rule[1][0]===$("expensePaidByMember").value)){
      warning.textContent="Ask the administrator to enable expense sharing, or explicitly untick the project arrangement for this payment.";warning.classList.remove("hidden");
    }
    const amount=Math.round(Number($("expenseAmount").value||0)*100),shares=allocateCostCents(amount,arrangement.rule);
    Object.entries(shares).forEach(([id,cents])=>{const item=document.createElement("span");item.textContent=memberName(id)+" · "+money(cents/100);preview.append(item);});
  }else{
    const method=$("expenseSplitMethod").value;
    summary.textContent=method==="PERSONAL"?"No split · payer bears the cost":((method==="EQUAL"?"Equal":"Custom")+" split · "+selectedExpenseShareMembers().map(memberName).join(" · "));
    if(arrangement.error){warning.textContent=arrangement.error;warning.classList.remove("hidden");}
    if(existing&&visible)summary.textContent+=" · recorded arrangement retained";
  }
}
function expenseCostPayload() {
  const previous=(state.data.expenses||[]).find(e=>e.id===($("expenseId").value||$("expenseMarkPaidId").value));
  if(previous&&["EQUAL","CUSTOM"].includes(String(previous.splitMethod||"").toUpperCase())&&!expenseSharingEnabled())throw new Error("Enable expense sharing before editing this recorded shared payment; its existing allocation must not be erased.");
  const arrangement=currentExpenseCostRule();
  if($("expenseUseRule").checked&&$("expenseMajorPlan").value){
    if(arrangement.error)throw new Error(arrangement.error);
    if(arrangement.rule[0]!=="NONE"){
      const result=projectCostPayload(arrangement.rule,$("expensePaidByMember").value,$("expenseAmount").value);
      if(result.splitMethod!=="PERSONAL"&&!expenseSharingEnabled())throw new Error("Enable expense sharing in Admin → Family settings, or untick the project arrangement for this payment.");
      return result;
    }
  }
  return expenseSharingPayload();
}

function addMajorPlanPhaseRow(phase) {
  const item=phase||{};
  const row=document.createElement("div");
  row.className="major-plan-phase-row"+(item.active===false?" archived":" ");
  row.dataset.phaseId=item.id||"";
  row.innerHTML='<span class="phase-drag" title="Phase order follows this list">↕</span><label>Work / phase name<input class="major-plan-phase-name" maxlength="80" required value="'+h(item.name||"")+'" placeholder="e.g. Foundation"></label><label>Phase budget<input class="major-plan-phase-amount" type="number" min="0" step="0.01" value="'+h(item.proposedAmount||"")+'" placeholder="0"></label><label class="phase-active-label"><input class="major-plan-phase-active" type="checkbox"'+(item.active===false?'':' checked')+'> Active</label><button class="danger-button" type="button" data-action="remove-major-plan-phase">'+(item.id?'Archive':'Remove')+'</button>';
  const editor=document.createElement("details");editor.className="phase-cost-details";editor.innerHTML='<summary>Cost sharing · '+h(costRuleLabel(item.costRule||["INHERIT"]))+'</summary><div class="phase-cost-rule"></div>';row.append(editor);
  renderProjectCostRuleEditor(editor.querySelector(".phase-cost-rule"),item.costRule||["INHERIT"],true);
  editor.addEventListener("change",()=>{try{editor.querySelector("summary").textContent="Cost sharing · "+costRuleLabel(collectProjectCostRule(editor.querySelector(".phase-cost-rule"),true));}catch(_){editor.querySelector("summary").textContent="Cost sharing · Review selection";}});
  $("majorPlanPhaseList").appendChild(row);
  row.querySelector(".major-plan-phase-active").addEventListener("change",function(event){row.classList.toggle("archived",!event.target.checked);updateMajorPlanPhaseBudgetSummary();});
  updateMajorPlanPhaseBudgetSummary();
}
function removeMajorPlanPhaseRow(button) {
  const row=button.closest(".major-plan-phase-row"); if(!row)return;
  if(row.dataset.phaseId){const active=row.querySelector(".major-plan-phase-active");active.checked=false;row.classList.add("archived");button.textContent="Archived";button.disabled=true;}
  else row.remove();
  updateMajorPlanPhaseBudgetSummary();
}
function updateMajorPlanPhaseBudgetSummary() {
  if(!$("majorPlanPhaseBudgetSummary"))return;
  const budget=Number($("majorPlanAmount").value||0);
  const total=all(".major-plan-phase-row",$("majorPlanPhaseList")).filter(function(row){return row.querySelector(".major-plan-phase-active").checked;}).reduce(function(sum,row){return sum+Number(row.querySelector(".major-plan-phase-amount").value||0);},0);
  const unallocated=budget-total;
  $("majorPlanPhaseBudgetSummary").classList.toggle("over-budget",unallocated<0);
  $("majorPlanPhaseBudgetSummary").textContent="Active phase budgets: "+money(total)+(budget?" · "+(unallocated>=0?"Unallocated "+money(unallocated):"Over budget by "+money(Math.abs(unallocated))):"");
}
async function saveMajorPlan(event) {
  event.preventDefault();
  const rows=all(".major-plan-phase-row",$("majorPlanPhaseList"));
  const phases=rows.map(row=>({id:row.dataset.phaseId||"",name:row.querySelector(".major-plan-phase-name").value.trim(),proposedAmount:row.querySelector(".major-plan-phase-amount").value,active:row.querySelector(".major-plan-phase-active").checked}));
  if(!phases.length||phases.some(p=>!p.name)||new Set(phases.map(p=>p.name.toLowerCase())).size!==phases.length)return toast("Add uniquely named project phases.","error");
  const id=$("majorPlanId").value;
  let notes;
  try{
    const rule=collectProjectCostRule($("majorPlanCostRule"),false);
    const overrides=rows.map((row,i)=>[projectPhaseRuleKey(phases[i]),collectProjectCostRule(row.querySelector(".phase-cost-rule"),true)]);
    notes=encodeProjectCostNotes($("majorPlanNotes").value,rule,overrides);
  }catch(error){return toast(error.message,"error");}
  if($("majorPlanCostRule").dataset.unmatched==="true"&&!window.confirm("Some previous sharing defaults are no longer matched to sub-projects. Save the reviewed arrangements and remove unmatched defaults? Existing expenses will not change."))return;
  const result=await mutate("saveMajorPlan",{id:id,name:$("majorPlanName").value.trim(),proposedAmount:$("majorPlanAmount").value,startDate:$("majorPlanStartDate").value,targetDate:$("majorPlanTargetDate").value,ownerId:$("majorPlanOwner").value,notes,phases},id?"Major plan updated.":"Major plan created. Add expenditure from its card.","majorPlanDialog","Saving major plan…");
  if(result&&!state.dataStale){const saved=majorPlanById(result.id||id);if(notes.includes("[MF-COST1]")&&(!saved||String(saved.notes||"").trim()!==notes))toast("Project saved, but sharing settings could not be verified. Review the project before recording shared payments.","error");}
}

async function saveExpense(event) {
  event.preventDefault();
  const form=$("expenseForm");
  if(form.dataset.saving==="true")return;
  const quick=form.classList.contains("quick-expense-mode"),scope=quickExpenseScope();
  const again=event.submitter===$("expenseSaveAnother")&&quick;
  const recurringId=$("expenseRecurringId").value,plannedId=$("expenseMarkPaidId").value;
  const action=recurringId?"markRecurringExpensePaid":plannedId?"markPlannedExpensePaid":$("expenseId").value?"updateExpense":"createExpense";
  const account=$("expenseFromAccount").value.trim(),date=$("expenseDate").value;
  // Regular and project are destinations, not payment frequencies or statuses.
  // Only project mode may attach a project to a quick expense.
  const projectId=quick&&scope==="regular"?"":$("expenseMajorPlan").value;
  const phaseId=projectId?$("expenseMajorPlanPhase").value:"";
  if(quick&&scope==="project"){
    if(!activeQuickExpenseProject(projectId)){
      toast("Choose an active project before saving.","error");
      $("expenseMajorPlan").focus();
      return;
    }
    const phase=phaseId?majorPlanPhaseById(phaseId):null;
    if(phaseId&&(!phase||phase.majorPlanId!==projectId||phase.active===false)){
      toast("Choose a phase belonging to this project, or select No phase.","error");
      $("expenseMajorPlanPhase").focus();
      return;
    }
  }
  let costPayload;try{costPayload=expenseCostPayload();}catch(error){return toast(error.message,"error");}
  form.dataset.saving="true";
  const saveButtons=all('button[type="submit"]',form);
  saveButtons.forEach(button=>button.disabled=true);
  try{
    const result=await mutate(action,Object.assign({
      id:recurringId||plannedId||$("expenseId").value,date:date,amount:$("expenseAmount").value,
      memberId:$("expenseId").value||$("expenseMarkPaidId").value?expenseMemberId((state.data.expenses||[]).find(e=>e.id===($("expenseId").value||$("expenseMarkPaidId").value))):"ALL",
      category:$("expenseCategory").value,subcategory:$("expenseSubcategory").value.trim(),
      sentTo:$("expenseSendTo").value.trim(),fromAccount:account,
      reason:$("expenseReason").value.trim(),entryType:recurringId?"RECURRING":$("expenseEntryType").value,
      majorPlanId:projectId,majorPlanPhaseId:phaseId
    },costPayload),recurringId?"Payment recorded and the next due date was calculated.":plannedId?"Preplanned expenditure marked as paid.":"Expenditure saved.","expenseDialog");
    if(result&&account){try{localStorage.setItem(LAST_EXPENSE_ACCOUNT_KEY,account);}catch(_){/* the record is already saved */}}
    if(result&&again&&!state.dataStale&&state.data&&hasModuleAccess("EXPENSES")){
      prepareNewDialog("expenseDialog");
      setExpenseFormMode("quick");
      $("expenseDate").value=date;
      $("expenseFromAccount").value=account;
      syncQuickExpenseDate();
      if(scope==="project"){
        setQuickExpenseScope("project");
        const retainedPlan=activeQuickExpenseProject(projectId)?projectId:"";
        const retainedPhase=retainedPlan&&majorPlanPhases(retainedPlan,false).some(item=>item.id===phaseId)?phaseId:"";
        fillMajorPlanLinkSelects($("expenseMajorPlan"),$("expenseMajorPlanPhase"),retainedPlan,retainedPhase,false);
        if(!retainedPlan)toast("The previous project is no longer active. Choose an active project for the next expense.","error");
        else if(phaseId&&!retainedPhase)toast("The previous phase is no longer active. Review the phase for the next expense.","error");
      }
      openDialog("expenseDialog");
    }
  }finally{
    delete form.dataset.saving;
    saveButtons.forEach(button=>button.disabled=false);
  }
}

async function saveExpenseSettlement(event) {
  event.preventDefault();
  if($("settlementFromMember").value===$("settlementToMember").value)return toast("Choose two different family members.","error");
  await mutate("createSettlement",{fromMemberId:$("settlementFromMember").value,toMemberId:$("settlementToMember").value,amount:$("settlementAmount").value,date:$("settlementDate").value,paymentMode:$("settlementPaymentMode").value.trim(),reference:$("settlementReference").value.trim(),notes:$("settlementNotes").value.trim()},"Settlement recorded and balances updated.","expenseSettlementDialog","Recording settlement…");
}

async function saveRecurringExpense(event) {
  event.preventDefault();
  const everyone = $("recurringNotifyEveryone").checked;
  const recipients = everyone ? ["ALL"] : all("input[name='recurringRecipient']:checked").map(function (el) { return el.value; });
  if (!recipients.length) return toast("Choose at least one email recipient.", "error");
  const id = $("recurringExpenseId").value;
  await mutate(id ? "updateRecurringExpense" : "createRecurringExpense", {
    id: id, title: $("recurringExpenseTitle").value.trim(), estimatedAmount: $("recurringExpenseAmount").value,
    memberId: $("recurringExpenseMember").value,
    frequency: $("recurringExpenseFrequency").value, intervalMonths: $("recurringExpenseIntervalMonths").value, nextDueDate: $("recurringExpenseDueDate").value,
    category: $("recurringExpenseCategory").value, subcategory: $("recurringExpenseSubcategory").value.trim(),
    sentTo: $("recurringExpenseSendTo").value.trim(), fromAccount: $("recurringExpenseFromAccount").value.trim(),
    reason: $("recurringExpenseReason").value.trim(), remindDays: $("recurringExpenseRemind").value,
    recipientIds: recipients.join(","), majorPlanId: $("recurringExpenseMajorPlan").value, majorPlanPhaseId: $("recurringExpenseMajorPlanPhase").value
  }, id ? "Regular payment updated." : "Regular payment added.", "recurringExpenseDialog");
}

async function importOldExpenses(event) {
  event.preventDefault();
  let entries;
  try { entries = parseOldExpenseRows($("bulkExpenseText").value); }
  catch (error) { return toast(error.message, "error"); }
  const result = await mutate("bulkCreateExpenses", { entries: entries }, plural(entries.length, "old expenditure") + " imported.", "bulkExpenseDialog", "Importing old expenditure…");
  if (result) { $("expenseMonth").value = ""; renderExpenses(); }
}

function prepareExpensePrintDialog() {
  const month = $("expenseMonth").value;
  if (month) {
    const parts = month.split("-").map(Number);
    const lastDay = new Date(parts[0], parts[1], 0).getDate();
    $("expensePrintFrom").value = month + "-01";
    $("expensePrintTo").value = month + "-" + String(lastDay).padStart(2, "0");
  } else if (state.data.expenses.length) {
    const dates = state.data.expenses.map(function (item) { return String(item.date).slice(0,10); }).filter(Boolean).sort();
    $("expensePrintFrom").value = dates[0] || currentMonth() + "-01";
    $("expensePrintTo").value = dates[dates.length - 1] || todayIso();
  }
  const recipients = Array.from(new Set(state.data.expenses.map(function (item) { return normalizeExpense(item).sentTo; }).filter(Boolean))).sort();
  const accounts = Array.from(new Set(state.data.expenses.map(function (item) { return normalizeExpense(item).fromAccount; }).filter(Boolean))).sort();
  const categories = Array.from(new Set(state.data.expenses.map(function (item) { return normalizeExpense(item).category; }).filter(Boolean))).sort();
  const subcategories = Array.from(new Set(state.data.expenses.map(function (item) { return normalizeExpense(item).subcategory; }).filter(Boolean))).sort();
  $("expensePrintSendTo").innerHTML = '<option value="">All recipients</option>' + recipients.map(function (value) { return '<option value="'+h(value)+'">'+h(value)+'</option>'; }).join("");
  $("expensePrintAccount").innerHTML = '<option value="">All accounts</option>' + accounts.map(function (value) { return '<option value="'+h(value)+'">'+h(value)+'</option>'; }).join("");
  $("expensePrintCategory").innerHTML = '<option value="">All categories</option>' + categories.map(function (value) { return '<option value="'+h(value)+'">'+h(value)+'</option>'; }).join("");
  $("expensePrintSubcategory").innerHTML = '<option value="">All subcategories</option>' + subcategories.map(function (value) { return '<option value="'+h(value)+'">'+h(value)+'</option>'; }).join("");
  $("expensePrintMajorPlan").innerHTML = '<option value="">All major plans</option>' + (state.data.majorPlans||[]).map(function (plan) { return '<option value="'+h(plan.id)+'">'+h(plan.name)+'</option>'; }).join("");
  fillExpenseMemberFilter($("expensePrintMember"));
  fillMemberFilter($("expensePrintPayer"));
  $("expensePrintPayer").options[0].textContent="Any payer";
  $("expensePrintStatus").value = $("expenseStatusFilter").value || "";
  $("expensePrintMember").value = $("expenseMemberFilter").value || "";
  $("expensePrintPayer").value = $("expensePayerFilter").value || "";
  $("expensePrintCategory").value = $("expenseCategoryFilter").value || "";
  $("expensePrintSubcategory").value = $("expenseSubcategoryFilter").value || "";
  $("expensePrintMajorPlan").value = $("expenseMajorPlanFilter").value || "";
  $("expensePrintScope").value=$("expenseScopeFilter").value;
  syncExpensePhaseFilter("expensePrintMajorPlan","expensePrintPhase");
  $("expensePrintPhase").value=$("expensePhaseFilter").value;
  fillExpenseCostFilter($("expensePrintCost"));$("expensePrintCost").value=$("expenseCostFilter").value;
  $("expensePrintSendTo").value = $("expenseSendToFilter").value || "";
  $("expensePrintAccount").value = $("expenseAccountFilter").value || "";
  $("expensePrintSearch").value = $("expenseSearch").value || "";
}

function viewExpenseRange() { openExpenseRangeOutput(false); }
function printExpenseRange(event) { event.preventDefault(); openExpenseRangeOutput(true); }

function openExpenseRangeOutput(autoPrint) {
  const from = $("expensePrintFrom").value, to = $("expensePrintTo").value;
  const status = $("expensePrintStatus").value, member=$("expensePrintMember").value, payer=$("expensePrintPayer").value, category = $("expensePrintCategory").value, subcategory = $("expensePrintSubcategory").value, majorPlanId=$("expensePrintMajorPlan").value;
  const scope=$("expensePrintScope").value,phase=$("expensePrintPhase").value,cost=$("expensePrintCost").value;
  const recipient = $("expensePrintSendTo").value, account = $("expensePrintAccount").value, query = normalize($("expensePrintSearch").value);
  const density = ["comfortable","compact","minimum"].indexOf($("expensePrintDensity").value) >= 0 ? $("expensePrintDensity").value : "comfortable";
  if (!from || !to) return toast("Choose both From date and To date.", "error");
  if (from > to) return toast("From date cannot be later than To date.", "error");
  const items = state.data.expenses.map(normalizeExpense).filter(function (item) {
    const date = String(item.date || "").slice(0,10);
    return date >= from && date <= to && (!status || item.status === status) && (!member || expenseMemberId(item)===member) && (!payer || item.paidByMemberId===payer) && (!category || item.category === category) && (!subcategory || item.subcategory === subcategory) && (!majorPlanId || item.majorPlanId===majorPlanId) && (!recipient || item.sentTo === recipient) && (!account || item.fromAccount === account) && expenseScopeMatches(item,scope,phase,cost) && expenseSearchMatches(item,query);
  }).sort(function (a,b) { return String(a.date).localeCompare(String(b.date)); });
  if (!items.length) return toast("No expenditure was found in the selected period.", "error");

  const paidTotal = items.filter(function(item){return item.status==="PAID";}).reduce(function (sum,item) { return sum + Number(item.amount || 0); }, 0);
  const plannedTotal = items.filter(function(item){return item.status==="PLANNED";}).reduce(function (sum,item) { return sum + Number(item.amount || 0); }, 0);
  const reportMemberSummary=expensePayerAnalyticsRows(items).map(function(row){return '<span><b>'+h(row.name)+'</b><small>Paid '+h(money(row.paid))+(row.planned?' · Planned '+h(money(row.planned)):'')+'</small></span>';}).join("");
  const familyName = (state.data.settings && state.data.settings.familyName) || "Our Family Hub";
  const appliedFilters = [status ? "Status: " + (status==="PLANNED"?"Preplanned":"Paid") : "", member ? "Historical beneficiary: "+memberName(member):"", payer ? "Paid by: "+memberName(payer):"", category ? "Category: " + category : "", subcategory ? "Subcategory: " + subcategory : "", majorPlanId ? "Project: "+majorPlanName(majorPlanId):"", scope ? "Type: "+(scope==="PROJECT"?"Projects":"Everyday"):"", phase ? "Sub-project: "+(phase==="__NONE__"?"Unassigned":majorPlanPhaseName(phase)):"", cost ? "Cost borne by: "+(cost==="__REVIEW__"?"Needs allocation review":memberName(cost)):"", recipient ? "Send to: " + recipient : "", account ? "From account: " + account : "", query ? "Search: " + $("expensePrintSearch").value.trim() : ""].filter(Boolean);
  const filterLine = appliedFilters.length ? '<p class="filters">'+h(appliedFilters.join(" · "))+'</p>' : "";
  const densityOptions = '<option value="density-comfortable"'+(density==="comfortable"?' selected':'')+'>Comfortable</option><option value="density-compact"'+(density==="compact"?' selected':'')+'>Compact</option><option value="density-minimum"'+(density==="minimum"?' selected':'')+'>Minimum width</option>';
  const reportResizeScript = "<script>(function(){var table=document.getElementById('expenseReportTable'),cols=Array.from(table.querySelectorAll('col')),drag=null,presets={comfortable:[45,120,110,100,145,135,135,165,140,140,165,300],compact:[38,100,92,85,120,115,115,140,115,115,145,250],minimum:[32,82,78,72,98,95,95,115,95,95,120,205]};function applyWidths(widths){var total=0;cols.forEach(function(col,i){var width=Math.max(32,Math.min(620,Number(widths[i])||100));col.style.width=width+'px';total+=width;});table.style.width=total+'px';}window.setReportDensity=function(value){var name=String(value).replace('density-','');document.body.className='density-'+name;applyWidths(presets[name]||presets.comfortable);};document.addEventListener('pointerdown',function(event){var handle=event.target.closest('.report-resizer');if(!handle)return;event.preventDefault();var index=Number(handle.dataset.col);drag={index:index,startX:event.clientX,startWidth:parseFloat(cols[index].style.width)||100,handle:handle};handle.classList.add('dragging');});document.addEventListener('pointermove',function(event){if(!drag)return;event.preventDefault();var widths=cols.map(function(col){return parseFloat(col.style.width)||100;});widths[drag.index]=drag.startWidth+event.clientX-drag.startX;applyWidths(widths);});document.addEventListener('pointerup',function(){if(!drag)return;drag.handle.classList.remove('dragging');drag=null;});window.setReportDensity('density-"+density+"');})();<\/script>";
  const rows = items.map(function (item,index) {
    return "<tr class='"+h(item.status.toLowerCase())+"'><td class='serial'>"+(index+1)+"</td><td class='number'>"+h(money(item.amount))+"</td><td>"+h(formatDate(item.date))+"</td><td>"+h(item.status==="PLANNED"?"Preplanned":"Paid")+"</td><td>"+h("By: "+expensePayerName(item))+"<br>"+h("Cost: "+expenseCostBorneLabel(item))+(expenseMemberId(item)!=="ALL"?"<br>"+h("Historical for: "+memberName(expenseMemberId(item))):"")+"</td><td>"+h(item.category)+"</td><td>"+h(item.subcategory)+"</td><td>"+h(majorPlanName(item.majorPlanId)||"—")+"</td><td>"+h(majorPlanPhaseName(item.majorPlanPhaseId)||"—")+"</td><td><strong>"+h(item.sentTo)+"</strong></td><td>"+h(item.fromAccount)+"</td><td class='reason'>"+h(item.reason)+"</td></tr>";
  }).join("");
  const reportWindow = window.open("", "familyExpenseReport", "width=1150,height=820");
  if (!reportWindow) return toast("Allow pop-ups for this page to view or print the selected expenditure.", "error");
  const autoPrintScript = autoPrint ? "<script>window.onload=function(){window.focus();setTimeout(function(){window.print();},200)};<\/script>" : "";
  reportWindow.document.open();
  reportWindow.document.write("<!doctype html><html><head><meta charset='utf-8'><title>Expenditure "+h(from)+" to "+h(to)+"</title><style>"+
    "@page{size:A4 landscape;margin:9mm}*{box-sizing:border-box}body{margin:0;color:#25243b;background:#f5f3fb;font:12px Arial,sans-serif}.report{max-width:1400px;margin:0 auto;padding:24px;background:white;min-height:100vh;overflow:auto}.screen-actions{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:flex-end;gap:8px;margin:-12px -12px 18px;padding:10px;background:rgba(255,255,255,.94);border-bottom:1px solid #e5e2ee}.screen-actions label{display:flex;align-items:center;gap:6px;color:#55566d;font-size:11px;font-weight:700}.screen-actions select,.screen-actions button{border:0;border-radius:9px;padding:9px 12px;font-weight:700}.screen-actions select{background:#f1eff7}.screen-actions button{cursor:pointer}.screen-actions .print{color:white;background:#6752c7}.screen-actions .close{color:#4d4e67;background:#efedf5}h1{margin:0 0 5px;font-size:24px}.family{color:#6752c7;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase}.period{margin:0;color:#66687d}.filters{margin:5px 0 0;color:#5f537f;font-size:11px;font-weight:700}.summary{display:flex;gap:14px;margin:16px 0 8px;padding:11px 14px;border:1px solid #dedbe9;border-radius:10px;background:#f7f5ff;font-weight:700}.summary strong{color:#4b389e}.member-breakdown{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}.member-breakdown span{padding:6px 9px;border:1px solid #dfdbea;border-radius:8px;background:#fff}.member-breakdown b,.member-breakdown small{display:block}.member-breakdown b{font-size:9px}.member-breakdown small{margin-top:2px;color:#68677b;font-size:8px}table{border-collapse:collapse;table-layout:fixed}th,td{padding:8px 7px;border:1px solid #dddce7;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{position:relative;color:#3e3a62;background:#e9e4fb;font-size:10px;text-transform:uppercase}tbody tr:nth-child(odd){background:#fff}tbody tr:nth-child(even){background:#edf6ff}tbody tr.planned{background:#fff8dc}.serial{text-align:center}.number{text-align:right;font-variant-numeric:tabular-nums}.reason{line-height:1.4}.report-resizer{position:absolute;right:-5px;top:0;width:11px;height:100%;z-index:2;cursor:col-resize;touch-action:none}.report-resizer:after{content:'';position:absolute;left:5px;top:20%;width:2px;height:60%;background:#b7afd0;border-radius:2px}.report-resizer:hover:after,.report-resizer.dragging:after{background:#6752c7}.density-compact{font-size:10px}.density-compact th,.density-compact td{padding:5px 4px}.density-minimum{font-size:8px}.density-minimum th,.density-minimum td{padding:3px;line-height:1.15}.density-minimum th{font-size:8px}.foot{margin-top:12px;color:#858699;font-size:10px;text-align:right}@media print{body{background:white;-webkit-print-color-adjust:exact;print-color-adjust:exact}.report{max-width:none;padding:0;overflow:visible}.screen-actions{display:none}.report-resizer{display:none}}"+
    "</style></head><body class='density-"+h(density)+"'><main class='report'><div class='screen-actions'><label>Column width <select onchange=\"setReportDensity(this.value)\">"+densityOptions+"</select></label><button class='close' type='button' onclick='window.close()'>Close view</button><button class='print' type='button' onclick='window.print()'>Print this report</button></div><div class='family'>"+h(familyName)+"</div><h1>Expenditure statement</h1><p class='period'>From "+h(formatDate(from))+" to "+h(formatDate(to))+"</p>"+filterLine+"<div class='summary'><span>"+h(plural(items.length,"entry","entries"))+"</span><span>Paid: <strong>"+h(money(paidTotal))+"</strong></span>"+(plannedTotal?"<span>Preplanned: <strong>"+h(money(plannedTotal))+"</strong></span>":"")+"</div><div class='member-breakdown'>"+reportMemberSummary+"</div><table id='expenseReportTable'><colgroup>"+Array(12).fill("<col>").join("")+"</colgroup><thead><tr>"+["Sl.","Amt (Rs.)","Date","Status","Payer / cost borne by","Category","Subcategory","Major plan","Phase","Send to","From Acct","Reason"].map(function(label,index){return "<th>"+h(label)+"<span class='report-resizer' data-col='"+index+"'></span></th>";}).join("")+"</tr></thead><tbody>"+rows+"</tbody></table><p class='foot'>Prepared "+h(new Date().toLocaleString("en-IN"))+" · FE v"+h(FRONTEND_VERSION)+" · BE v"+h(state.data.backendVersion||state.backendVersion||"—")+"</p></main>"+reportResizeScript+autoPrintScript+"</body></html>");
  reportWindow.document.close();
  $("expensePrintDialog").close();
}

function parseOldExpenseRows(text) {
  const source = String(text || "").replace(/\r/g, "").trim();
  if (!source) throw new Error("Paste at least one expenditure row.");
  const firstLine = source.split("\n").filter(function (line) { return line.trim(); })[0] || "";
  const parsedRows = /^\s*\|/.test(firstLine) ? source.split("\n").filter(function (line) { return line.trim(); }).map(parseMarkdownRow) : parseDelimitedRows(source, source.indexOf("\t") >= 0 ? "\t" : ",");
  let rows = parsedRows.map(function (columns, index) { return { rowNumber: index + 1, columns: columns }; }).filter(function (row) { return row.columns.some(function (value) { return String(value).trim(); }) && !isImportedHeading(row.columns) && !isMarkdownDivider(row.columns); });
  if (!rows.length) throw new Error("No expenditure rows were found below the heading.");
  if (rows.length > 500) throw new Error("Import no more than 500 records at a time.");
  return rows.map(function (row) {
    const rowNumber = row.rowNumber, columns = normalizeImportedColumns(row.columns);
    const amount = Number(String(columns[0]).replace(/₹|rs\.?/ig, "").replace(/,/g, "").trim());
    if (!isFinite(amount) || amount <= 0) throw new Error("Row " + rowNumber + " has an invalid amount: " + String(columns[0] || "blank") + ".");
    const date = parseImportedDate(columns[1]);
    if (!date) throw new Error("Row " + rowNumber + " has an invalid date: " + String(columns[1] || "blank") + ". Use DD/MM/YYYY, DD-MMM-YYYY or YYYY-MM-DD.");
    const sentTo = String(columns[2] || "Not specified").trim().slice(0,100) || "Not specified";
    const fromAccount = String(columns[3] || "Not specified").trim().slice(0,100) || "Not specified";
    const reason = String(columns[4] || "Old expenditure").trim().slice(0,500) || "Old expenditure";
    return { amount: amount, date: date, sentTo: sentTo, fromAccount: fromAccount, reason: reason, entryType: "OLD" };
  });
}

function parseMarkdownRow(line) { const text=String(line||"").trim(); return (text.charAt(0)==="|"?text.slice(1):text).replace(/\|\s*$/,"").split("|").map(function(value){return value.trim();}); }

function parseDelimitedRows(text, delimiter) {
  const rows=[]; let row=[],value="",quoted=false;
  for(let i=0;i<text.length;i++){
    const char=text[i];
    if(char==='"'&&quoted&&text[i+1]==='"'){value+='"';i++;}
    else if(char==='"')quoted=!quoted;
    else if(char===delimiter&&!quoted){row.push(value);value="";}
    else if(char==='\n'&&!quoted){row.push(value);rows.push(row);row=[];value="";}
    else value+=char;
  }
  row.push(value);rows.push(row);return rows;
}

function normalizeImportedColumns(columns) {
  const values = columns.map(function (value) { return String(value == null ? "" : value).replace(/\u00a0/g," ").trim(); });
  if (values.length > 5 && /^\d+$/.test(values[0]) && /^\d{3}(?:\.\d+)?$/.test(values[1]) && parseImportedDate(values[2])) values.splice(0,2,values[0]+","+values[1]);
  while (values.length > 5 && !values[values.length - 1]) values.pop();
  if (values.length > 5) return values.slice(0,4).concat([values.slice(4).filter(Boolean).join(" · ")]);
  while (values.length < 5) values.push("");
  return values;
}

function isImportedHeading(columns) { const first=normalize(columns[0]),second=normalize(columns[1]); return (/amt|amount/.test(first)&&/date/.test(second)) || (first==="sl no"&&/amt|amount/.test(second)); }
function isMarkdownDivider(columns) { return columns.length > 1 && columns.every(function (value) { return /^\s*:?-{3,}:?\s*$/.test(String(value)); }); }

function parseImportedDate(value) {
  const text = String(value || "").trim().replace(/,/g, ""); let match;
  if ((match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) return validIsoDate(match[1], match[2], match[3]);
  if ((match = text.match(/^(\d{4})[\/.](\d{1,2})[\/.](\d{1,2})$/))) return validIsoDate(match[1], match[2], match[3]);
  if ((match = text.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})$/))) return validIsoDate(normalizeImportedYear(match[3]), match[2], match[1]);
  if ((match = text.match(/^(\d{1,2})[\s\-\/]+([A-Za-z]{3,9})[\s\-\/]+(\d{2}|\d{4})$/))) { const month=importedMonthNumber(match[2]); return month ? validIsoDate(normalizeImportedYear(match[3]),month,match[1]) : ""; }
  if (/^\d{5}(?:\.\d+)?$/.test(text)) { const serial=Number(text); if (serial>=20000&&serial<=80000) { const date=new Date(Date.UTC(1899,11,30)+Math.floor(serial)*86400000); return date.toISOString().slice(0,10); } }
  return "";
}

function normalizeImportedYear(year) { const number=Number(year); return number<100 ? 2000+number : number; }
function importedMonthNumber(value) { const months={jan:1,january:1,feb:2,february:2,mar:3,march:3,apr:4,april:4,may:5,jun:6,june:6,jul:7,july:7,aug:8,august:8,sep:9,september:9,oct:10,october:10,nov:11,november:11,dec:12,december:12}; return months[normalize(value)]||0; }

function validIsoDate(year, month, day) {
  const iso = String(year).padStart(4, "0") + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
  const date = new Date(iso + "T00:00:00Z");
  return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : "";
}
async function saveIncome(event) {
  event.preventDefault();
  await mutate($("incomeId").value ? "updateIncome" : "createIncome", {
    id: $("incomeId").value, date: $("incomeDate").value, amount: $("incomeAmount").value,
    source: $("incomeSource").value.trim(), category: $("incomeCategory").value,
    receivedBy: $("incomeReceivedBy").value, receivingMode: $("incomeMode").value
  }, "Income saved.", "incomeDialog");
}
async function saveTarget(event) {
  event.preventDefault();
  if ($("targetSaveButton").disabled) return;
  $("targetSaveButton").disabled=true;
  try {
  if(!hasModuleAccess("TARGETS"))return;
  if(!$("targetTitle").disabled){for(const field of all("input,select,textarea",$("targetFinancialFields"))){if(!field.checkValidity()){jumpTargetEditor("goal");field.reportValidity();return;}}}
  const payload={title:$("targetTitle").value.trim(),targetAmount:$("targetAmount").value,dueDate:$("targetDueDate").value,category:$("targetCategory").value,ownerId:$("targetOwner").value,notes:$("targetNotes").value.trim()};
  const id=$("targetEditId").value;
  if(!id&&!targetCreatePlansSynced()){await mutate("createTarget",payload,"Target created. Open Work plan to add phases.","targetDialog");return;}
  const item=id?state.data.targets.find(function(x){return x.id===id;}):null;if(id&&(!item||!mayDelete(item)))return;
  const raw={version:targetAllocationSupported()?6:targetMonitoringSupported()?5:targetSubprojectsSupported()?4:targetProjectLinksSupported()?3:2,status:$("targetPlanStatus").value,phases:targetEditorPhases(),...(targetProjectLinksSupported()?{projectId:$("targetProjectSelect").value}:{})};
  if(raw.projectId){const ids=raw.phases.map(p=>p.projectPhaseId).filter(Boolean);if(new Set(ids).size!==ids.length){jumpTargetEditor("phases");setTargetPhaseFilter("");return toast("Map each expense phase only once.","error");}}
  const invalidIndex=raw.phases.findIndex(function(p){return !p.title||p.startDate&&p.dueDate&&p.startDate>p.dueDate||p.budget!==""&&(!Number.isFinite(Number(p.budget))||Number(p.budget)<0||Number(p.budget)>100000000000)||p.progress===""||!Number.isInteger(Number(p.progress))||Number(p.progress)<0||Number(p.progress)>100;});
  if(invalidIndex>=0){const row=all(".target-phase-editor-row",$("targetMilestoneEditor"))[invalidIndex];jumpTargetEditor("phases");setTargetPhaseFilter("");row.scrollIntoView({block:"center"});row.querySelector(".target-phase-name").focus();return toast("Phase "+(invalidIndex+1)+": check name, dates, budget and progress (0–100).","error");}
  if(raw.phases.some(p=>(p.tasks||[]).some(t=>!t.title||t.title.length>100)||p.status==="COMPLETED"&&(p.tasks||[]).some(t=>t.status!=="COMPLETED"))){jumpTargetEditor("phases");setTargetPhaseFilter("");return toast("Each work item needs a name. Complete all work items before completing its sub-project.","error");}
  if(raw.version>=5)raw.status=overallPhaseStatus(raw.phases,raw.status);
  if(raw.status==="COMPLETED"&&raw.phases.some(function(p){return p.status!=="COMPLETED";})){jumpTargetEditor("phases");return toast("Complete all phases before marking the target completed.","error");}
  const invalidSpend=all(".phase-spent",$("targetMilestoneEditor")).some(el=>!el.checkValidity());
  if(invalidSpend||(allocatedSpend(raw.phases)>Number(item&&item.currentAmount||0)+0.004)){jumpTargetEditor("phases");return toast("Use positive amounts within the recorded contributions. Check each phase.","error");}
  if(raw.phases.some(p=>p.details.length>300)){jumpTargetEditor("phases");setTargetPhaseFilter("");return toast("Shorten phase notes to leave room for the amount.","error");}
  if(raw.version>=6){
    const prior=item?targetPlanFor(item):{phases:[]};
    raw.historicalSpent=historicalAmount(prior);
    if(allocatedSpend(raw.phases)>raw.historicalSpent+0.004){jumpTargetEditor("phases");return toast("Use Allocate earlier spending on the project card to confirm or increase earlier expenditure.","error");}
  }
  const plan=normalizeTargetPlan(raw);
  if(!id){await mutate("createTarget",Object.assign(payload,{plan}),"Target and work plan created.","targetDialog");return;}
  if(targetPlansSynced()){
    if(!targetDetailedPlansSynced()){plan.version=1;plan.phases=plan.phases.map(function(p){return {title:p.title,dueDate:p.dueDate,status:p.status};});}
    const result=await mutate("updateTargetPlan",Object.assign(payload,{id,plan,createMissingExpensePhases:targetSubprojectsSupported()&&isAdmin()&&hasModuleAccess("EXPENSES")&&$("targetCreateMissingPhases").checked&&!!plan.projectId,expectedUpdatedAt:$("targetEditId").dataset.updatedAt||""}),"Target and completion plan updated.","targetDialog");
    if(result){try{localStorage.removeItem(localTargetPlanKey(id));}catch(error){}}
  }else{
    try{localStorage.setItem(localTargetPlanKey(id),JSON.stringify(plan));}catch(error){return toast("Could not save the device-only plan. Check storage permissions.","error");}
    $("targetDialog").close();renderTargets();toast("Completion plan saved on this device only.","success");
  }
  } finally { $("targetSaveButton").disabled=false; }
}
async function saveContribution(event) {
  event.preventDefault();
  await mutate("addContribution", { targetId: $("contributionTargetId").value, date: $("contributionDate").value, amount: $("contributionAmount").value, note: $("contributionNote").value.trim() }, "Savings contribution added.", "contributionDialog");
}
async function saveImportantDate(event) {
  event.preventDefault();
  const everyone = $("notifyEveryone").checked;
  const recipients = everyone ? ["ALL"] : all("input[name='dateRecipient']:checked").map(function (el) { return el.value; });
  if (!recipients.length) return toast("Choose at least one email recipient.", "error");
  const calendarSystem=$("importantDateCalendarSystem").value;
  const sakaDate=sakaIso($("importantDateSakaYear").value,$("importantDateSakaMonth").value,$("importantDateSakaDay").value);
  const eventDate=calendarSystem==="SAKA"?sakaToGregorian($("importantDateSakaYear").value,$("importantDateSakaMonth").value,$("importantDateSakaDay").value,false):calendarSystem==="ODIA"?$("importantDateOdiaEquivalent").value:$("importantDateValue").value;
  if(!eventDate)return toast("Enter a valid date in the selected calendar.","error");
  const id=$("importantDateId").value;
  const payload={
    id:id, title:$("importantDateTitle").value.trim(), occasionLabel:$("importantDateOccasion").value.trim(), eventDate:eventDate,
    calendarSystem:calendarSystem, calendarDate:sakaDate, reminderBasis:$("importantDateReminderBasis").value,
    odiaYear:$("importantDateOdiaYear").value.trim(), odiaMonth:$("importantDateOdiaMonth").value, odiaPaksha:$("importantDateOdiaPaksha").value, odiaTithi:$("importantDateOdiaTithi").value,
    eventType:$("importantDateType").value, repeatYearly:$("importantDateRepeat").checked,
    remindDays:$("importantDateRemind").value, recipientIds:recipients.join(","), notes:$("importantDateNotes").value.trim()
  };
  showLoading(state.pendingImportantDatePhoto?"Saving reminder and photo to Google Drive…":"Saving reminder…");
  try {
    let browserOdiaOccurrence="";
    if(isAdmin()&&calendarSystem!=="ODIA"&&reminderBasisIncludes(payload.reminderBasis,"ODIA")){
      $("loadingText").textContent="Identifying the Bhubaneswar sunrise tithi…";
      try {
        const panchangCache={},derived=await deriveBrowserOdiaTithi(eventDate,panchangCache);
        payload.autoOdiaPaksha=derived.odiaPaksha; payload.autoOdiaTithi=derived.odiaTithi;
        if(payload.repeatYearly)browserOdiaOccurrence=await resolveBrowserOdiaOccurrence(eventDate,derived.odiaPaksha,derived.odiaTithi,panchangCache);
      } catch(browserLookupError) {
        console.warn("Browser Panchang fallback unavailable; the backend will try.",browserLookupError);
      }
      $("loadingText").textContent=state.pendingImportantDatePhoto?"Saving reminder and photo to Google Drive…":"Saving reminder…";
    }
    const saved=await api(id?"updateImportantDate":"createImportantDate",payload),savedId=saved.id;
    let odiaMappingWarning="",photoWarning="";
    if(browserOdiaOccurrence){
      try { await api("saveAutomaticOdiaReminderMapping",{dateId:savedId,gregorianDate:browserOdiaOccurrence}); }
      catch(mappingError){ odiaMappingWarning="The reminder was saved, but its next Odia occurrence could not be cached. Use Odia years to add it manually."; console.warn(mappingError); }
    }
    try {
      if(isAdmin()&&state.removeImportantDatePhoto&&id)await api("deleteImportantDatePhoto",{id:savedId});
      if(isAdmin()&&state.pendingImportantDatePhoto)await uploadOriginalPhoto("IMPORTANT_DATE",savedId,state.pendingImportantDatePhoto,{});
    } catch(photoError) { photoWarning="The reminder was saved, but the photo could not be stored. Edit this reminder and try the photo again."; console.warn(photoError); }
    if($("dateDialog").open)$("dateDialog").close();
    await refreshData(); toast("Reminder saved for " + reminderBasisLabel(payload.reminderBasis) + ".","success");
    if(odiaMappingWarning)toast(odiaMappingWarning,"error");
    if(photoWarning)toast(photoWarning,"error");
  } catch(error){if(!handleSessionError(error))toast(friendlyApiError(error),"error");}
  finally{hideLoading();}
}

async function savePhoto(event) {
  event.preventDefault();
  if (!state.pendingPhoto) return toast("Choose a photo first.", "error");
  showLoading("Saving original photo privately to Google Drive…");
  try {
    await uploadOriginalPhoto("MEMORY", "", state.pendingPhoto, {title: $("photoTitle").value.trim(), caption: $("photoCaption").value.trim(), takenDate: $("photoTakenDate").value});
    if ($("photoDialog").open) $("photoDialog").close();
    await refreshData(); toast("Original photo saved; the dashboard will use its lightweight copy.", "success");
  } catch(error) { if(!handleSessionError(error)) toast(friendlyApiError(error), "error"); }
  finally { hideLoading(); }
}
async function saveExperience(event) {
  event.preventDefault();
  await mutate($("experienceId").value ? "updateExperience" : "createExperience", { id: $("experienceId").value, title: $("experienceTitle").value.trim(), experienceDate: $("experienceDate").value, place: $("experiencePlace").value.trim(), story: $("experienceStory").value.trim(), tags: $("experienceTags").value.trim() }, "Experience saved.", "experienceDialog");
}
async function saveDiary(event) {
  event.preventDefault();
  await mutate($("diaryId").value ? "updateDiary" : "createDiary", { id: $("diaryId").value, diaryDate: $("diaryDate").value, mood: $("diaryMood").value, title: $("diaryTitle").value.trim(), body: $("diaryBody").value.trim(), tags: $("diaryTags").value.trim() }, "Diary entry saved.", "diaryDialog");
}
async function saveMember(event) {
  event.preventDefault();
  const id = $("memberId").value;
  const permissions = all("input[name='memberPermission']:checked").map(function (el) { return el.value; });
  const payload = { id: id, name: $("memberName").value.trim(), username: $("memberUsername").value.trim(), email: $("memberEmail").value.trim(), mobile: $("memberMobile").value.trim(), passwordLoginEnabled: $("memberPasswordLogin").checked, otpLoginEnabled: $("memberOtpLogin").checked, role: $("memberRole").value, password: $("memberPassword").value, active: $("memberActive").checked, permissions: permissions };
  if (!id && payload.passwordLoginEnabled && !payload.password) return toast("Enter a password for the new member, or disable password sign-in and enable verified email OTP.", "error");
  if (!payload.passwordLoginEnabled && !payload.otpLoginEnabled) return toast("Enable password sign-in, verified email OTP sign-in, or both.", "error");
  if (payload.otpLoginEnabled && !payload.email) return toast("Add an email address before enabling email OTP sign-in.", "error");
  if (id && id === state.data.user.id && payload.password) {
    showLoading("Updating your administrator password…");
    try { await api("saveMember", payload); if ($("memberDialog").open) $("memberDialog").close(); window.alert("Your password was updated. Please sign in again with the new password."); clearLocalSession(); showLogin(); }
    catch (error) { if (!handleSessionError(error)) toast(error.message, "error"); }
    finally { hideLoading(); }
    return;
  }
  await mutate("saveMember", payload, id ? "Member updated." : "Family member added.", "memberDialog");
}
function openMemberPhotoDialog(id) {
  const member=(state.data.adminMembers||[]).find(function(item){return item.id===id;});
  if(!member||!isAdmin())return;
  $("memberPhotoForm").reset(); state.pendingMemberPhoto=null; $("photoMemberId").value=member.id; $("photoMemberName").textContent=member.name+" (@"+member.username+")";
  $("memberPhotoCurrent").innerHTML=member.photoThumbData?'<img src="'+h(member.photoThumbData)+'" alt="'+h(member.name)+'">':'<span>'+h(String(member.name||"?").charAt(0).toUpperCase())+'</span>';
  $("deleteMemberPhoto").classList.toggle("hidden",!member.photoThumbData); openDialog("memberPhotoDialog");
}
async function saveMemberPhoto(event) {
  event.preventDefault();
  if(!state.pendingMemberPhoto)return toast("Choose a profile photo first.","error");
  showLoading("Saving original member photo privately to Google Drive…");
  try { await uploadOriginalPhoto("MEMBER",$("photoMemberId").value,state.pendingMemberPhoto,{}); if($("memberPhotoDialog").open)$("memberPhotoDialog").close(); await refreshData(); toast("Member photo updated.","success"); }
  catch(error){if(!handleSessionError(error))toast(friendlyApiError(error),"error");}
  finally{hideLoading();}
}
async function deleteMemberPhoto() {
  const id=$("photoMemberId").value;
  if(!id||!window.confirm("Delete this member’s profile photo? The Drive file will be moved to Trash."))return;
  await mutate("deleteMemberPhoto",{id:id},"Member photo removed.","memberPhotoDialog","Removing member photo…");
}
function renderSmartBudgetSettings() {
  const cfg=state.data.smartBudgetPlanner||{};
  $("smartBudgetEnabled").checked=cfg.enabled===true;
  $("smartBudgetMonthlyLimit").value=Number(cfg.monthlyLimit||0)||"";
  const allowed=new Set(Array.isArray(cfg.allowedMemberIds)?cfg.allowedMemberIds:[]);
  const members=(state.data.adminMembers||state.data.members||[]).filter(m=>m.active!==false&&m.role!=="ADMIN");
  $("smartBudgetMemberOptions").innerHTML=members.length?members.map(m=>'<label class="check-row"><input type="checkbox" data-smart-budget-member="'+h(m.id)+'" '+(allowed.has(m.id)?"checked":"")+'> '+h(m.name)+'</label>').join(""):'<small>No active family member accounts are available.</small>';
  const limits=cfg.categoryLimits&&typeof cfg.categoryLimits==="object"?cfg.categoryLimits:{};
  const categories=activeExpenseCategories();
  $("smartBudgetCategoryLimits").innerHTML=categories.length?categories.map(category=>'<label>'+h(category.name)+'<input type="number" min="0" max="1000000000" step="0.01" data-smart-budget-category="'+h(category.name)+'" value="'+(Number(limits[category.name]||0)||"")+'" placeholder="No limit"></label>').join(""):'<small>No active categories are configured.</small>';
  all("[data-smart-budget-alert]").forEach(input=>{input.checked=Array.isArray(cfg.alerts)?cfg.alerts.map(Number).includes(Number(input.dataset.smartBudgetAlert)):true;});
}
async function saveSmartBudgetSettings() {
  if(!isAdmin())return;
  const allowedMemberIds=all("[data-smart-budget-member]:checked").map(input=>input.dataset.smartBudgetMember);
  const categoryLimits={};
  all("[data-smart-budget-category]").forEach(input=>{const value=Number(input.value||0);if(value>0)categoryLimits[input.dataset.smartBudgetCategory]=value;});
  const alerts=all("[data-smart-budget-alert]:checked").map(input=>Number(input.dataset.smartBudgetAlert));
  await mutate("saveSmartBudgetSettings",{
    enabled:$("smartBudgetEnabled").checked,
    monthlyLimit:Number($("smartBudgetMonthlyLimit").value||0),
    allowedMemberIds:allowedMemberIds,
    categoryLimits:categoryLimits,
    alerts:alerts
  },"Smart Budget Planner settings saved.");
}
function renderSmartBudgetPlanner() {
  if(!state.data||!smartBudgetPlannerVisible())return;
  const cfg=state.data.smartBudgetPlanner||{};
  const monthInput=$("smartBudgetMonth");
  if(!monthInput.value)monthInput.value=currentMonth();
  const month=monthInput.value||currentMonth(),today=todayIso(),daysInMonth=new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate();
  const selected=(state.data.expenses||[]).map(normalizeExpense).filter(x=>String(x.date||"").slice(0,7)===month);
  const paid=selected.filter(x=>String(x.status||"PAID").toUpperCase()==="PAID");
  const planned=selected.filter(x=>String(x.status||"").toUpperCase()!=="PAID");
  const paidTotal=paid.reduce((sum,x)=>sum+Number(x.amount||0),0);
  const plannedTotal=planned.reduce((sum,x)=>sum+Number(x.amount||0),0);
  const projectPaid=paid.filter(x=>!!(x.majorPlanId||String(x.entryType||"").toUpperCase()==="PROJECT")).reduce((sum,x)=>sum+Number(x.amount||0),0);
  const budget=Number(cfg.monthlyLimit||0),pct=budget>0?paidTotal/budget*100:0;
  const isCurrentMonth=month===today.slice(0,7),elapsed=isCurrentMonth?Math.max(1,Number(today.slice(8,10))):daysInMonth;
  const projection=isCurrentMonth?paidTotal/elapsed*daysInMonth:paidTotal;
  const remaining=budget>0?budget-paidTotal:null;
  const fmt=value=>money(Math.round((Number(value)||0)*100)/100);
  $("smartBudgetSummary").innerHTML=
    '<article class="smart-budget-card budget-actual"><small>Paid actual</small><strong>'+h(fmt(paidTotal))+'</strong><em>'+h(paid.length+' paid record(s)')+'</em></article>'+
    '<article class="smart-budget-card budget-planned"><small>Planned payments</small><strong>'+h(fmt(plannedTotal))+'</strong><em>Not included in paid total</em></article>'+
    '<article class="smart-budget-card budget-limit"><small>Monthly limit</small><strong>'+(budget>0?h(fmt(budget)):'Not set')+'</strong><em>'+(budget>0?h((pct).toFixed(1)+'% used'):'Set a limit in Administration')+'</em></article>'+
    '<article class="smart-budget-card budget-projection"><small>'+ (isCurrentMonth?'Projected month-end':'Month actual')+'</small><strong>'+h(fmt(projection))+'</strong><em>'+(isCurrentMonth?'Linear estimate from paid spending to date':'Completed-period actual')+'</em></article>'+
    '<article class="smart-budget-card budget-remaining"><small>Budget remaining</small><strong>'+(remaining===null?'—':h(fmt(remaining)))+'</strong><em>'+(remaining!==null?(remaining<0?'Over limit':'Based on paid expenditure'):'No monthly limit configured')+'</em></article>';
  const levels=Array.isArray(cfg.alerts)?cfg.alerts.map(Number):[];
  const alertItems=[];
  if(budget>0)levels.forEach(level=>{if(pct>=level)alertItems.push({level:level,label:'Monthly family limit',amount:paidTotal,limit:budget});});
  Object.keys(cfg.categoryLimits||{}).forEach(name=>{
    const limit=Number(cfg.categoryLimits[name]||0);if(limit<=0)return;
    const amount=paid.filter(x=>String(x.category||"Other")===name).reduce((sum,x)=>sum+Number(x.amount||0),0),ratio=amount/limit*100;
    levels.forEach(level=>{if(ratio>=level)alertItems.push({level:level,label:name,amount:amount,limit:limit});});
  });
  $("smartBudgetAlertStatus").textContent=alertItems.length?alertItems.length+" alert(s) reached":"Within configured thresholds";
  $("smartBudgetAlerts").innerHTML=alertItems.length?alertItems.sort((a,b)=>b.level-a.level).map(item=>'<div class="smart-budget-alert level-'+item.level+'"><strong>'+item.level+'%</strong><span>'+h(item.label)+'</span><em>'+h(fmt(item.amount))+' / '+h(fmt(item.limit))+'</em></div>').join(""):'<p class="smart-budget-clear">'+(budget>0||Object.keys(cfg.categoryLimits||{}).length?'No configured alert threshold has been reached for this period.':'No budget limits have been configured yet.')+'</p>';
  const categoryRows=Object.keys(cfg.categoryLimits||{}).filter(name=>Number(cfg.categoryLimits[name])>0).map(name=>{
    const limit=Number(cfg.categoryLimits[name]),amount=paid.filter(x=>String(x.category||"Other")===name).reduce((sum,x)=>sum+Number(x.amount||0),0),ratio=amount/limit*100,width=Math.max(0,Math.min(100,ratio));
    return '<article class="smart-budget-category"><div><strong>'+h(name)+'</strong><span>'+h(fmt(amount))+' / '+h(fmt(limit))+'</span></div><div class="smart-budget-track"><i style="width:'+width.toFixed(1)+'%"></i></div><small>'+ratio.toFixed(1)+'% used</small></article>';
  });
  $("smartBudgetCategoryCards").innerHTML=categoryRows.length?categoryRows.join(""):'<p class="smart-budget-clear">No category-wise limits are configured. An administrator can add them in Administration → Smart budget.</p>';
  $("smartBudgetAlertStatus").classList.toggle("success",!alertItems.length);
  const note=document.getElementById("smartBudgetProjectNote");
  if(note)note.remove();
  $("smartBudgetSummary").insertAdjacentHTML("afterend",'<p id="smartBudgetProjectNote" class="smart-budget-project-note">Project-linked payments: <strong>'+h(fmt(projectPaid))+'</strong> · included within Paid actual above; not an additional amount.</p>');
}
async function saveSettings(event) {
  event.preventDefault();
  const result = await mutate("saveSettings", {
    familyName: $("settingFamilyName").value.trim(),
    currency: $("settingCurrency").value,
    timezone: $("settingTimezone").value.trim(),
    calendarDisplayMode: $("settingCalendarDisplayMode").value,
    odiaFestivalAutoEnabled: $("settingOdiaFestivalAutoEnabled").checked,
    odiaPersonalAutoEnabled: $("settingOdiaPersonalAutoEnabled").checked,
    dashboardClockHighlight: safeClockHighlight($("settingDashboardClockHighlight").value),
    parentsPortraitCaption: $("settingParentsPortraitCaption").value.trim(),
    memoryPhotoLimit: Number($("settingMemoryPhotoLimit").value),
    traditionPhotoLimit: Number($("settingTraditionPhotoLimit").value),
    memoryUploadPolicy: $("settingMemoryUploadPolicy").value,
    memoryPrintPages: Number($("settingMemoryPrintPages").value),
    sessionIdleMinutes: Number($("settingSessionIdleMinutes").value),
    sessionClosePolicy: "KEEP_UNTIL_IDLE",
    monthlyExpenseBudget: Number($("settingMonthlyExpenseBudget").value)||0,
    expenseSettlementEnabled: $("settingExpenseSettlementEnabled").checked
  }, "Family settings updated.");
  if (result) resetIdleTimer();
}

function quickExpenseLinkUrl(item) {
  const url=new URL("quick-expense.html",window.location.href);
  url.searchParams.set("t",item.token||"");
  return url.href;
}
function localDateTimeValue(value) {
  if(!value)return "";
  const date=new Date(value),offset=date.getTimezoneOffset()*60000;
  return new Date(date.getTime()-offset).toISOString().slice(0,16);
}
function quickExpenseDefaultTimes() {
  const from=new Date(),until=new Date(from.getTime()+7*86400000);
  return {from:localDateTimeValue(from.toISOString()),until:localDateTimeValue(until.toISOString())};
}
function prepareQuickExpenseLinkDialog(item) {
  const times=quickExpenseDefaultTimes(),link=item||{};
  $("quickExpenseLinkForm").reset();
  $("quickExpenseLinkId").value=link.id||"";
  $("quickExpenseLinkDialogTitle").textContent=link.id?"Edit expenditure link":"Create expenditure link";
  $("quickExpenseLinkTitle").value=link.title||"Travel expenses";
  $("quickExpenseLinkFrom").value=localDateTimeValue(link.validFrom)||times.from;
  $("quickExpenseUntilDisabled").checked=!link.validUntil;
  $("quickExpenseLinkUntil").value=link.validUntil?localDateTimeValue(link.validUntil):"";
  $("quickExpensePayerMode").value=link.payerMode||"ANYONE";
  fillMemberSelect($("quickExpenseFixedPayer"),link.fixedPayerMemberId||state.data.user.id,false);
  fillMemberSelect($("quickExpenseDefaultMember"),link.defaultMemberId||"ALL",true);
  $("quickExpenseMaxAmount").value=Number(link.maxAmount||100000);
  fillExpenseCategorySelect($("quickExpenseDefaultCategory"),link.defaultCategory||(activeExpenseCategories().some(function(category){return category.name==="Travel";})?"Travel":""));
  fillExpenseSubcategorySelect($("quickExpenseDefaultSubcategory"),$("quickExpenseDefaultCategory").value,link.defaultSubcategory||"");
  $("quickExpenseDefaultAccount").value=link.defaultFromAccount||"Cash / UPI";
  $("quickExpenseDefaultPlan").innerHTML=majorPlanOptions(link.defaultMajorPlanId||"",false);
  $("quickExpenseDefaultPlan").value=link.defaultMajorPlanId||"";
  syncQuickExpenseLinkFields();
  syncQuickExpenseLinkValidity();
}
function syncQuickExpenseLinkFields() {
  $("quickExpenseFixedPayerRow").classList.toggle("hidden",$("quickExpensePayerMode").value!=="FIXED");
  $("quickExpenseFixedPayer").required=$("quickExpensePayerMode").value==="FIXED";
}
function syncQuickExpenseLinkSubcategories() {
  fillExpenseSubcategorySelect($("quickExpenseDefaultSubcategory"),$("quickExpenseDefaultCategory").value,"");
}
function syncQuickExpenseLinkValidity(){const permanent=$("quickExpenseUntilDisabled").checked,until=$("quickExpenseLinkUntil");until.disabled=permanent;until.required=!permanent;if(permanent)until.value="";else if(!until.value)until.value=quickExpenseDefaultTimes().until;}
async function saveQuickExpenseLink(event) {
  event.preventDefault();
  const from=$("quickExpenseLinkFrom").value,until=$("quickExpenseUntilDisabled").checked?"":$("quickExpenseLinkUntil").value;
  const result=await mutate("saveQuickExpenseLink",{
    id:$("quickExpenseLinkId").value,
    title:$("quickExpenseLinkTitle").value.trim(),
    validFrom:from?new Date(from).toISOString():"",
    validUntil:until?new Date(until).toISOString():"",
    payerMode:$("quickExpensePayerMode").value,
    fixedPayerMemberId:$("quickExpenseFixedPayer").value,
    defaultMemberId:$("quickExpenseDefaultMember").value,
    defaultCategory:$("quickExpenseDefaultCategory").value,
    defaultSubcategory:$("quickExpenseDefaultSubcategory").value,
    defaultFromAccount:$("quickExpenseDefaultAccount").value.trim(),
    defaultMajorPlanId:$("quickExpenseDefaultPlan").value,
    maxAmount:Number($("quickExpenseMaxAmount").value)
  },"Quick expenditure link saved.","quickExpenseLinkDialog","Creating private quick-entry link…");
  if(result&&!state.dataStale&&state.data){const item=(state.data.quickExpenseLinks||[]).find(function(link){return link.id===result.id;});if(item)await copyText(quickExpenseLinkUrl(item),"Link copied. Share it only with the travellers who should add expenses.");}
}
function editQuickExpenseLink(id) {
  const item=(state.data.quickExpenseLinks||[]).find(function(link){return link.id===id;});
  if(!item)return;
  prepareQuickExpenseLinkDialog(item);openDialog("quickExpenseLinkDialog");
}
async function copyText(text,message) {
  try{await navigator.clipboard.writeText(text);toast(message||"Copied.","success");}
  catch(error){window.prompt("Copy this private link:",text);}
}
function copyQuickExpenseLink(id) {
  if (state.dataStale) return toast("Refresh the register before copying a private link.", "error");
  const item=(state.data.quickExpenseLinks||[]).find(function(link){return link.id===id;});
  if(item)copyText(quickExpenseLinkUrl(item),"Quick expenditure link copied.");
}
async function toggleQuickExpenseLink(id,active) {
  const verb=active?"turn off":"reactivate";
  if(!window.confirm("Do you want to "+verb+" this quick expenditure link?"))return;
  await mutate("setQuickExpenseLinkActive",{id:id,active:!active},active?"Quick link turned off.":"Quick link reactivated.");
}
async function regenerateQuickExpenseLink(id) {
  if(!window.confirm("Replace this private link? The old link will immediately stop working."))return;
  const result=await mutate("regenerateQuickExpenseLink",{id:id},"A new private link was generated.",null,"Replacing the private quick-entry link…");
  if(result&&!state.dataStale&&state.data){const item=(state.data.quickExpenseLinks||[]).find(function(link){return link.id===id;});if(item)copyText(quickExpenseLinkUrl(item),"New link copied. The previous link no longer works.");}
}
function quickExpenseLinkStatus(item) {
  const now=Date.now(),from=new Date(item.validFrom||0).getTime(),until=item.validUntil?new Date(item.validUntil).getTime():Infinity;
  if(!item.active)return {label:"Off",className:"inactive"};
  if(from>now)return {label:"Scheduled",className:"scheduled"};
  if(until<now)return {label:"Expired",className:"expired"};
  return {label:"Active",className:"active"};
}
function renderQuickExpenseLinks() {
  const list=$("quickExpenseLinkList"),items=state.data.quickExpenseLinks||[];
  if(!items.length){list.innerHTML='<p class="muted">No quick link created yet. Create one before a trip or busy period.</p>';return;}
  list.innerHTML=items.map(function(item){
    const status=quickExpenseLinkStatus(item),payer=item.payerMode==="FIXED"?memberName(item.fixedPayerMemberId):item.payerMode==="MEMBERS_ONLY"?"Family members":"Members or another person";
    const period=new Date(item.validFrom).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})+" → "+(item.validUntil?new Date(item.validUntil).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"until revoked");
    return '<article class="quick-link-row"><div class="quick-link-row-main"><span class="quick-link-status '+h(status.className)+'">'+h(status.label)+'</span><div><strong>'+h(item.title)+'</strong><small>'+h(period)+'</small><small>'+h(payer)+' · '+h(item.defaultCategory)+' · limit '+h(money(item.maxAmount))+'</small><small>'+h(plural(Number(item.submissionCount||0),"saved entry","saved entries"))+(item.lastUsedAt?' · Last used '+h(new Date(item.lastUsedAt).toLocaleString("en-IN")):'')+'</small></div></div><div class="quick-link-row-actions"><button class="tiny-button primary-copy" data-action="copy-quick-expense-link" data-id="'+h(item.id)+'">Copy link</button><button class="tiny-button" data-action="edit-quick-expense-link" data-id="'+h(item.id)+'">Edit</button><button class="tiny-button" data-action="toggle-quick-expense-link" data-id="'+h(item.id)+'" data-active="'+(item.active?'true':'false')+'">'+(item.active?'Turn off':'Reactivate')+'</button><button class="tiny-button danger-text" data-action="regenerate-quick-expense-link" data-id="'+h(item.id)+'">Replace link</button></div></article>';
  }).join("");
}
async function refreshOdiaCalendarNow() {
  const result=await mutate("refreshOdiaFestivals",{},"Odia calendar refreshed.",null,"Downloading and calculating Odia calendar dates…");
  if(!result||state.dataStale)return;
  const festival=result.festival&&result.festival.count!==undefined?result.festival.count:state.data.odiaFestivals.length;
  const personal=result.personal&&result.personal.created!==undefined?result.personal.created:0;
  if(result.errors&&result.errors.length)toast("Refresh completed with cached fallback: "+result.errors.join(" "),"error");
  else toast("Odia calendar refreshed: "+festival+" public festivals · "+personal+" personal occurrence"+(personal===1?"":"s")+" added.","success");
}
async function createBackupNow() {
  const result = await mutate("createBackupNow", {}, "Dashboard backup created.", null, "Creating a private Drive backup…");
  if (result && result.url && window.confirm("Backup created successfully. Open the backup copy now?")) window.open(result.url, "_blank", "noopener");
}

async function organizeDriveNow() {
  const result = await mutate("organizeDriveStorage", {}, "MyFamily Drive folders organized.", null, "Organizing MyFamily files safely in Google Drive…");
  if (!result) return;
  if (result.warnings && result.warnings.length) toast("Organization completed with " + plural(result.warnings.length, "item") + " needing a manual check.", "error");
}

function noteDataSync() {
  state.dataStale = false;
  state.lastDataSync = new Date();
  renderDataStatus();
}
function renderDataStatus() {
  const badge = $("dashboardSyncStatus"), banner = $("dashboardRefreshNotice");
  if (!badge || !banner) return;
  const offline = navigator.onLine === false;
  const stale = state.dataStale;
  badge.textContent = offline ? "Offline" : stale ? "Refresh needed" : state.lastDataSync ? "Data loaded" : "Not loaded";
  badge.classList.toggle("needs-refresh", offline || stale);
  badge.title = state.lastDataSync ? "Last loaded: " + state.lastDataSync.toLocaleString("en-IN") : "No data loaded yet";
  banner.classList.toggle("hidden", !state.data || (!offline && !stale));
  $("dashboardRefreshMessage").textContent = offline
    ? "Internet connection unavailable. Displayed data may be out of date. Reconnect before saving."
    : "Displayed data may be out of date. Refresh the register before making another change.";
  $("refreshDashboardButton").disabled = offline;
}
async function retryDashboardRefresh() {
  if (!state.token || navigator.onLine === false) return;
  showLoading("Refreshing family records…");
  try { await refreshData(); toast("Family records refreshed.", "success"); }
  catch (error) { if (!handleSessionError(error)) toast("Refresh failed. Please try again when the connection is available.", "error"); }
  finally { hideLoading(); }
}
async function mutate(action, payload, successMessage, closeId, loadingMessage) {
  if (state.dataStale || navigator.onLine === false) {
    renderDataStatus();
    toast("Refresh your records after reconnecting before making another change.", "error");
    return null;
  }
  const token = state.token;
  showLoading(loadingMessage || "Saving changes…");
  try {
    const result = await api(action, payload);
    if (!token || token !== state.token || !state.data) return null;
    if (closeId && $(closeId).open) $(closeId).close();
    try {
      await refreshData();
      toast(successMessage || (result && result.message) || "Saved.", "success");
    } catch (error) {
      if (token !== state.token || handleSessionError(error)) return null;
      state.dataStale = true;
      renderDataStatus();
      toast("Saved on the server. Refresh the register; do not submit the same change again.", "success");
    }
    return result;
  } catch (error) {
    if (token === state.token && !handleSessionError(error)) {
      const message = friendlyApiError(error);
      toast(/too long|timed out/i.test(message) ? message + " The request may already have saved. Refresh and check before retrying." : message, "error");
      if (/too long|timed out/i.test(message)) { state.dataStale = true; renderDataStatus(); }
    }
    return null;
  } finally { hideLoading(); }
}
async function refreshData() {
  if (refreshPromise) return refreshPromise;
  const token = state.token;
  const operation = (async function(){
    const data = await api("bootstrap",{});
    if (!token || token !== state.token) throw new Error("Session changed during refresh.");
    state.data = normalizeBootstrapData(data);
    renderVersionLabels();
    renderAll();
    noteDataSync();
    return state.data;
  })();
  refreshPromise = operation;
  try { return await operation; }
  finally { if (refreshPromise === operation) refreshPromise = null; }
}
async function confirmDelete(action, id, message) { if (window.confirm(message)) await mutate(action, { id: id }, "Deleted."); }

function editExpense(id) {
  const item = state.data.expenses.find(function (x) { return x.id === id; }); if (!item) return;
  const expense = normalizeExpense(item); prepareNewDialog("expenseDialog"); $("expenseId").value = expense.id; fillMemberSelect($("expenseMember"), expenseMemberId(expense), true); $("expenseEntryType").value = expense.status === "PLANNED" ? "PREPLANNED" : (expense.entryType === "PREPLANNED" ? "PREPLANNED" : "REGULAR"); $("expenseDate").value = expense.date; $("expenseAmount").value = expense.amount; fillExpenseCategorySelect($("expenseCategory"), expense.category); fillExpenseSubcategorySelect($("expenseSubcategory"), expense.category, expense.subcategory); fillMajorPlanLinkSelects($("expenseMajorPlan"),$("expenseMajorPlanPhase"),expense.majorPlanId||"",expense.majorPlanPhaseId||"",true); $("expenseSendTo").value = expense.sentTo; $("expenseFromAccount").value = expense.fromAccount; $("expenseReason").value = expense.reason; resetExpenseSharingForm(expense); $("expenseDialogTitle").textContent = "Edit expenditure"; syncExpenseEntryType(); openDialog("expenseDialog");
}
function openPlannedPayment(id) {
  const item = state.data.expenses.find(function (x) { return x.id === id; }); if (!item) return;
  const expense = normalizeExpense(item); prepareNewDialog("expenseDialog"); $("expenseMarkPaidId").value = expense.id; fillMemberSelect($("expenseMember"), expenseMemberId(expense), true); $("expenseEntryType").value = "REGULAR"; $("expenseEntryType").disabled = true; $("expenseDate").value = todayIso(); $("expenseAmount").value = expense.amount; fillExpenseCategorySelect($("expenseCategory"), expense.category); fillExpenseSubcategorySelect($("expenseSubcategory"), expense.category, expense.subcategory); fillMajorPlanLinkSelects($("expenseMajorPlan"),$("expenseMajorPlanPhase"),expense.majorPlanId||"",expense.majorPlanPhaseId||"",true); $("expenseSendTo").value = expense.sentTo; $("expenseFromAccount").value = expense.fromAccount; $("expenseReason").value = expense.reason; resetExpenseSharingForm(expense); $("expenseDialogTitle").textContent = "Mark preplanned expenditure as paid"; $("expenseRecurringNote").textContent = "Planned for " + formatDate(expense.date) + ". Confirm the actual payment date and amount."; $("expenseRecurringNote").classList.remove("hidden"); syncExpenseEntryType(); openDialog("expenseDialog");
}
function openRecurringPayment(id) {
  const item = state.data.recurringExpenses.find(function (x) { return x.id === id; }); if (!item) return;
  prepareNewDialog("expenseDialog"); $("expenseRecurringId").value = item.id; fillMemberSelect($("expenseMember"), "ALL", true); $("expenseEntryType").value = "REGULAR"; $("expenseEntryType").disabled = true; $("expenseDate").value = todayIso(); $("expenseAmount").value = Number(item.estimatedAmount || 0) || ""; fillExpenseCategorySelect($("expenseCategory"), item.category); fillExpenseSubcategorySelect($("expenseSubcategory"), item.category, item.subcategory || "General"); fillMajorPlanLinkSelects($("expenseMajorPlan"),$("expenseMajorPlanPhase"),item.majorPlanId||"",item.majorPlanPhaseId||"",true); $("expenseSendTo").value = item.sentTo; $("expenseFromAccount").value = item.fromAccount; $("expenseReason").value = item.reason; resetExpenseSharingForm(item); $("expenseDialogTitle").textContent = "Mark “" + item.title + "” as paid"; $("expenseRecurringNote").textContent = "Due " + formatDate(item.nextDueDate) + ". You can change the actual amount or payment details before saving."; $("expenseRecurringNote").classList.remove("hidden"); syncExpenseEntryType(); openDialog("expenseDialog");
}
function editRecurringExpense(id) {
  const item = state.data.recurringExpenses.find(function (x) { return x.id === id; }); if (!item) return;
  prepareNewDialog("recurringExpenseDialog"); $("recurringExpenseId").value = item.id; fillMemberSelect($("recurringExpenseMember"), expenseMemberId(item), true); $("recurringExpenseTitle").value = item.title; $("recurringExpenseAmount").value = Number(item.estimatedAmount || 0) || ""; $("recurringExpenseFrequency").value = item.frequency; $("recurringExpenseIntervalMonths").value=item.intervalMonths||1; syncRecurringFrequency(); $("recurringExpenseDueDate").value = item.nextDueDate; fillExpenseCategorySelect($("recurringExpenseCategory"), item.category); fillExpenseSubcategorySelect($("recurringExpenseSubcategory"), item.category, item.subcategory || "General"); fillMajorPlanLinkSelects($("recurringExpenseMajorPlan"),$("recurringExpenseMajorPlanPhase"),item.majorPlanId||"",item.majorPlanPhaseId||"",true); $("recurringExpenseSendTo").value = item.sentTo; $("recurringExpenseFromAccount").value = item.fromAccount; $("recurringExpenseReason").value = item.reason; $("recurringExpenseRemind").value = item.remindDays || "7,1,0";
  const ids = String(item.recipientIds || "ALL").split(","); const everyone = ids.indexOf("ALL") >= 0; $("recurringNotifyEveryone").checked = everyone; $("recurringRecipientChecks").classList.toggle("hidden", everyone); renderRecurringRecipientChecks(ids); $("recurringExpenseDialogTitle").textContent = "Edit regular payment"; openDialog("recurringExpenseDialog");
}
function openMajorPlanExpense(id, planned, phaseId) {
  const plan=majorPlanById(id); if(!plan||String(plan.status||"ACTIVE").toUpperCase()!=="ACTIVE")return toast("Reopen this major plan before adding expenditure.","error");
  prepareNewDialog("expenseDialog"); fillMemberSelect($("expenseMember"), "ALL", true); $("expenseEntryType").value=planned?"PREPLANNED":"REGULAR"; fillMajorPlanLinkSelects($("expenseMajorPlan"),$("expenseMajorPlanPhase"),plan.id,phaseId||"",false); syncExpenseEntryType(); $("expenseDialogTitle").textContent=(planned?"Add preplanned expenditure · ":"Add paid expenditure · ")+plan.name+(phaseId?" · "+majorPlanPhaseName(phaseId):""); openDialog("expenseDialog");
}
function openGoalProjectExpense(id,phaseId){
  if(!hasModuleAccess("EXPENSES")||!activeQuickExpenseProject(id))return;
  openMajorPlanExpense(id,false,phaseId);
  if($("expenseDialog").open){setExpenseFormMode("quick");$("expenseDialogTitle").textContent="Add project expense · "+majorPlanName(id)+(phaseId?" · "+majorPlanPhaseName(phaseId):"");}
}
function openProjectLedger(id){
  if(!hasModuleAccess("EXPENSES")||!majorPlanById(id))return;
  EXPENSE_DETAIL_FILTER_IDS.forEach(key=>$(key).value="");
  $("expenseMonth").value="";$("expenseMajorPlanFilter").value=id;$("expenseScopeFilter").value="PROJECT";
  goTo("expenses");
  requestAnimationFrame(()=>$("expenseFilterPanel").scrollIntoView({block:"start",behavior:"smooth"}));
}
async function createTargetProject(id){
  if(!isAdmin()||!targetProjectLinksSupported()||!hasModuleAccess("EXPENSES"))return;
  const item=state.data.targets.find(t=>t.id===id);if(!item||targetPlanFor(item).projectId)return;
  await mutate("createTargetProject",{id,expectedUpdatedAt:String(item.updatedAt||"")},"Expense project created and linked.");
}
function editMajorPlan(id) {
  const plan=majorPlanById(id); if(!plan||!isAdmin())return;
  prepareNewDialog("majorPlanDialog"); $("majorPlanId").value=plan.id; $("majorPlanName").value=plan.name; $("majorPlanAmount").value=plan.proposedAmount; $("majorPlanStartDate").value=plan.startDate; $("majorPlanTargetDate").value=plan.targetDate; fillMemberSelect($("majorPlanOwner"),plan.ownerId||"ALL",true); const meta=setupProjectCostEditor(plan); $("majorPlanNotes").value=meta.notes; $("majorPlanPhaseList").innerHTML=""; majorPlanPhases(plan.id,true).forEach(p=>addMajorPlanPhaseRow(Object.assign({},p,{costRule:phaseCostOverride(meta,p)||["INHERIT"]}))); $("majorPlanDialogTitle").textContent="Edit major plan"; updateMajorPlanPhaseBudgetSummary(); openDialog("majorPlanDialog");
}
async function setMajorPlanStatus(id,status,message) { if(!isAdmin()||!window.confirm(message))return; await mutate("setMajorPlanStatus",{id:id,status:status},status==="COMPLETED"?"Major plan completed and preserved in history.":status==="ARCHIVED"?"Major plan archived.":"Major plan reopened."); }
function editIncome(id) {
  const item = state.data.income.find(function (x) { return x.id === id; }); if (!item) return;
  prepareNewDialog("incomeDialog"); $("incomeId").value = item.id; $("incomeDate").value = item.date; $("incomeAmount").value = item.amount; $("incomeSource").value = item.source; $("incomeCategory").value = item.category; fillMemberSelect($("incomeReceivedBy"), item.receivedBy); $("incomeMode").value = item.receivingMode; $("incomeDialogTitle").textContent = "Edit income"; openDialog("incomeDialog");
}
function openContribution(id) { const target = state.data.targets.find(function (x) { return x.id === id; }); if (!target) return; prepareNewDialog("contributionDialog"); $("contributionTargetId").value = id; $("contributionTitle").textContent = "Add to “" + target.title + "”"; const f=targetFunding(target); $("targetContributionSummary").textContent="Saved "+money(f.saved)+" · "+(f.remaining?money(f.remaining)+" still needed":f.surplus?money(f.surplus)+" surplus":"Funding goal reached"); openDialog("contributionDialog"); }
function openTargetCorrection(id){
  const item=state.data.targets.find(t=>t.id===id);if(!item||!mayDelete(item)||!targetSubprojectsSupported()||!hasModuleAccess("TARGETS"))return;
  $("targetCorrectionForm").reset();
  $("targetCorrectionId").value=id;$("targetCorrectionExpected").value=Number(item.currentAmount||0);
  $("targetCorrectionAmount").value=Number(item.currentAmount||0);
  $("targetCorrectionTitle").textContent=item.title;
  $("targetCorrectionCurrent").textContent=money(item.currentAmount);
  $("targetCorrectionHistory").innerHTML=(item.contributionHistory||[]).map(c=>'<div class="correction-history-row"><span><b>'+h(formatDate(c.date))+'</b><small>'+h(c.note||"Contribution")+'</small></span><strong class="'+(Number(c.amount)<0?"correction-negative":"")+'">'+h(money(c.amount))+'</strong></div>').join("")||'<p class="muted">No contribution history available.</p>';
  renderTargetCorrectionPreview();openDialog("targetCorrectionDialog");
}
function renderTargetCorrectionPreview(){
  const input=$("targetCorrectionAmount"),before=Number($("targetCorrectionExpected").value||0),after=Number(input.value),valid=input.value!==""&&Number.isFinite(after)&&after>=0&&input.checkValidity();
  const delta=Math.round((after-before)*100)/100;
  $("targetCorrectionPreview").textContent=valid?(delta===0?"No change to recorded total":(delta>0?"Increase by ":"Reduce by ")+money(Math.abs(delta))+" · New total "+money(after)):"Enter a valid corrected amount.";
}
async function saveTargetCorrection(event){
  event.preventDefault();const button=$("targetCorrectionSave");if(button.disabled)return;
  const item=state.data.targets.find(t=>t.id===$("targetCorrectionId").value);if(!item||!mayDelete(item)||!targetSubprojectsSupported())return;
  const amount=Number($("targetCorrectionAmount").value),before=Number($("targetCorrectionExpected").value);
  if(amount+0.004<historicalAmount(targetPlanFor(item)))return toast("Correct confirmed earlier spending first using Allocate earlier spending.","error");
  if(amount===before){$("targetCorrectionDialog").close();return;}
  if(!$("targetCorrectionReason").value.trim())return toast("Enter the reason for this correction.","error");
  button.disabled=true;try{await mutate("adjustTargetAmount",{id:item.id,amount,expectedAmount:before,reason:$("targetCorrectionReason").value.trim()},"Recorded amount corrected. History preserved.","targetCorrectionDialog");}finally{button.disabled=false;}
}
function editImportantDate(id) {
  const item = state.data.importantDates.find(function (x) { return x.id === id; }); if (!item) return;
  prepareNewDialog("dateDialog"); $("importantDateId").value = item.id; $("importantDateTitle").value = item.title; $("importantDateOccasion").value=item.occasionLabel||""; $("importantDateValue").value = item.eventDate; $("importantDateCalendarSystem").value=["GREGORIAN","SAKA","ODIA"].includes(item.calendarSystem)?item.calendarSystem:"GREGORIAN"; const saka=item.calendarDate?{year:Number(String(item.calendarDate).slice(0,4)),month:Number(String(item.calendarDate).slice(5,7)),day:Number(String(item.calendarDate).slice(8,10))}:gregorianToSaka(item.eventDate); if(saka){$("importantDateSakaYear").value=saka.year;$("importantDateSakaMonth").value=String(saka.month);$("importantDateSakaDay").value=saka.day;} $("importantDateOdiaYear").value=item.odiaYear||""; $("importantDateOdiaMonth").value=item.odiaMonth||"BAISAKHA"; $("importantDateOdiaPaksha").value=item.odiaPaksha||"SHUKLA"; $("importantDateOdiaTithi").value=item.odiaTithi||1; $("importantDateOdiaEquivalent").value=item.eventDate; syncImportantDateCalendar(); const basis=String(item.reminderBasis||"").toUpperCase()==="BOTH"?"GREGORIAN_SAKA":String(item.reminderBasis||item.calendarSystem||"GREGORIAN").toUpperCase(); $("importantDateReminderBasis").value=["GREGORIAN","SAKA","ODIA","GREGORIAN_SAKA","GREGORIAN_ODIA","SAKA_ODIA","ALL"].includes(basis)?basis:"GREGORIAN"; $("importantDateType").value = item.eventType; $("importantDateRepeat").checked = item.repeatYearly; $("importantDateRemind").value = item.remindDays; $("importantDateNotes").value = item.notes || ""; state.pendingImportantDatePhoto=null; state.removeImportantDatePhoto=false; setImportantDatePhotoPreview(item.photoThumbData||null); $("removeImportantDatePhoto").classList.toggle("hidden",!item.photoThumbData); $("importantDateAdminControls").classList.toggle("hidden",!isAdmin());
  const ids = String(item.recipientIds || "").split(","); const everyone = ids.indexOf("ALL") >= 0; $("notifyEveryone").checked = everyone; $("recipientChecks").classList.toggle("hidden", everyone); renderRecipientChecks(ids); $("dateDialogTitle").textContent = "Edit reminder"; openDialog("dateDialog");
}
function openOdiaMappingDialog(id) {
  if(!isAdmin())return;
  const item=state.data.importantDates.find(function(entry){return entry.id===id;}); if(!item)return;
  state.odiaMappingDateId=id; $("odiaMappingForm").reset(); $("odiaMappingId").value=""; $("odiaMappingYear").value=""; $("odiaMappingGregorianDate").value=""; $("odiaMappingSourceNote").value="";
  $("odiaMappingReminderTitle").textContent=item.occasionLabel||item.title; $("odiaMappingPanjikaLabel").textContent=formatOdiaPanjika(item);
  renderOdiaMappingList(item); openDialog("odiaMappingDialog");
}
function renderOdiaMappingList(item) {
  const mappings=(item.odiaMappings||[]).slice().sort(function(a,b){return String(a.gregorianDate).localeCompare(String(b.gregorianDate));});
  $("odiaMappingList").innerHTML=mappings.length?mappings.map(function(mapping){return '<div class="odia-mapping-row"><span><strong>'+(mapping.odiaYear?'Odia Sal '+h(mapping.odiaYear):'Automatic Odia occurrence')+'</strong><small>'+h(formatEnglishDate(mapping.gregorianDate))+' · '+h(formatOdiaScriptDate(mapping.gregorianDate))+(mapping.sourceNote?' · '+h(mapping.sourceNote):'')+'</small></span><button class="danger-button" type="button" data-action="delete-odia-mapping" data-id="'+h(mapping.id)+'">Delete</button></div>';}).join(""):'<p class="empty-state compact-empty">No yearly Odia dates saved yet.</p>';
}
async function saveOdiaReminderMapping(event) {
  event.preventDefault(); if(!state.odiaMappingDateId)return;
  const result=await mutate("saveOdiaReminderMapping",{id:$("odiaMappingId").value,dateId:state.odiaMappingDateId,odiaYear:$("odiaMappingYear").value.trim(),gregorianDate:$("odiaMappingGregorianDate").value,sourceNote:$("odiaMappingSourceNote").value.trim()},"Verified Odia Panjika date saved.",null,"Saving verified Panjika date…");
  if(result){if(!state.dataStale){const item=state.data.importantDates.find(function(entry){return entry.id===state.odiaMappingDateId;});if(item)renderOdiaMappingList(item);}$("odiaMappingForm").reset();}
}
async function deleteOdiaReminderMapping(id) {
  if(!window.confirm("Delete this verified Odia Panjika year mapping?"))return;
  const result=await mutate("deleteOdiaReminderMapping",{id:id},"Odia Panjika mapping deleted.",null,"Deleting mapping…");
  if(result){const item=state.data.importantDates.find(function(entry){return entry.id===state.odiaMappingDateId;});if(item)renderOdiaMappingList(item);}
}
function editExperience(id) {
  const item = state.data.experiences.find(function (x) { return x.id === id; }); if (!item) return;
  prepareNewDialog("experienceDialog"); $("experienceId").value = item.id; $("experienceTitle").value = item.title; $("experienceDate").value = item.experienceDate; $("experiencePlace").value = item.place || ""; $("experienceStory").value = item.story; $("experienceTags").value = item.tags || ""; $("experienceDialogTitle").textContent = "Edit experience"; openDialog("experienceDialog");
}
function editDiary(id) {
  const item = state.data.diary.find(function (x) { return x.id === id; }); if (!item) return;
  prepareNewDialog("diaryDialog"); $("diaryId").value = item.id; $("diaryDate").value = item.diaryDate; $("diaryMood").value = item.mood; $("diaryTitle").value = item.title; $("diaryBody").value = item.body; $("diaryTags").value = item.tags || ""; $("diaryDialogTitle").textContent = "Edit diary entry"; openDialog("diaryDialog");
}
function editMember(id) {
  const item = (state.data.adminMembers || []).find(function (x) { return x.id === id; }); if (!item) return;
  prepareNewDialog("memberDialog"); $("memberId").value = item.id; $("memberName").value = item.name; $("memberUsername").value = item.username; $("memberEmail").value = item.email || ""; $("memberMobile").value = item.mobile || ""; $("memberPasswordLogin").checked = item.passwordLoginEnabled !== false; $("memberOtpLogin").checked = item.otpLoginEnabled === true; $("memberRole").value = item.role; setMemberPermissions(item.permissions || []); syncMemberAccessRole(); $("memberActive").checked = item.active; $("memberPassword").value = ""; $("memberPassword").required = false; $("memberDialogTitle").textContent = "Edit family member"; openDialog("memberDialog");
}
function setMemberPermissions(permissions) { all("input[name='memberPermission']").forEach(function (el) { el.checked = permissions.indexOf(el.value) >= 0; }); }
function syncMemberLoginMethods() { $("memberPassword").required = !$("memberId").value && $("memberPasswordLogin").checked; }
function syncMemberAccessRole() { const admin = $("memberRole").value === "ADMIN"; if (admin) setMemberPermissions(["EXPENSES","INCOME","TARGETS","DATES","CALENDAR","PHOTOS","EXPERIENCES","DIARY","STICKY_WRITE"]); all("input[name='memberPermission']").forEach(function (el) { el.disabled = admin; }); }
function openMemberPasswordDialog(id) {
  const member = (state.data.adminMembers || []).find(function (item) { return item.id === id; });
  if (!member) return;
  $("memberPasswordForm").reset();
  $("passwordMemberId").value = member.id;
  $("passwordMemberName").textContent = member.name + " (@" + member.username + ")";
  $("adminMemberPassword").type = "password";
  $("confirmAdminMemberPassword").type = "password";
  $("toggleAdminMemberPassword").textContent = "Show password";
  openDialog("memberPasswordDialog");
  setTimeout(function () { $("adminMemberPassword").focus(); }, 50);
}
function toggleAdminMemberPasswordVisibility() {
  const show = $("adminMemberPassword").type === "password";
  $("adminMemberPassword").type = show ? "text" : "password";
  $("confirmAdminMemberPassword").type = show ? "text" : "password";
  $("toggleAdminMemberPassword").textContent = show ? "Hide password" : "Show password";
}
function generateAdminMemberPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const values = new Uint32Array(12);
  crypto.getRandomValues(values);
  let password = "F" + Array.from(values, function (value) { return alphabet[value % alphabet.length]; }).join("") + "7";
  $("adminMemberPassword").value = password;
  $("confirmAdminMemberPassword").value = password;
  $("adminMemberPassword").type = "text";
  $("confirmAdminMemberPassword").type = "text";
  $("toggleAdminMemberPassword").textContent = "Hide password";
}
async function saveAdminMemberPassword(event) {
  event.preventDefault();
  const id = $("passwordMemberId").value;
  const password = $("adminMemberPassword").value;
  if (password !== $("confirmAdminMemberPassword").value) return toast("The two passwords do not match.", "error");
  showLoading("Changing member password…");
  try {
    await api("setMemberPassword", { id: id, password: password });
    if ($("memberPasswordDialog").open) $("memberPasswordDialog").close();
    if (id === state.data.user.id) {
      window.alert("Your administrator password was changed. Please sign in again with the new password.");
      clearLocalSession();
      showLogin();
    } else {
      await refreshData();
      toast("Password changed. The member’s old password and sessions are no longer valid.", "success");
    }
  } catch (error) {
    if (!handleSessionError(error)) toast(error.message, "error");
  } finally { hideLoading(); }
}
async function resetMemberPassword(id) {
  if (!window.confirm("Generate a new temporary password for this member? Their old password will stop working and all existing sessions will be signed out.")) return;
  showLoading("Generating a temporary password…");
  try { const result = await api("resetMemberPassword", { id: id }); window.alert("Temporary password: " + result.newPassword + "\n\nPlease give this password privately to the family member."); if (id === state.data.user.id) { clearLocalSession(); showLogin(); } else await refreshData(); }
  catch (error) { if (!handleSessionError(error)) toast(error.message, "error"); } finally { hideLoading(); }
}

function renderAll() {
  const settings = state.data.settings || {};
  applyDashboardClockTheme();
  startDashboardClock();
  document.title = (settings.familyName || "Our Family Hub") + " · Family Dashboard";
  $("sidebarFamilyName").textContent = settings.familyName || "Our Family Hub";
  $("loginFamilyName").textContent = settings.familyName || "Our Family Hub";
  $("userName").textContent = state.data.user.name;
  $("userRole").textContent = state.data.user.role === "ADMIN" ? "Administrator" : "Family member";
  const verificationBadge=$("userVerificationBadge"),emailVerified=!!state.data.user.emailVerified; verificationBadge.textContent=emailVerified?"✓ Email verified":"Email not verified"; verificationBadge.classList.toggle("verified",emailVerified); verificationBadge.classList.remove("hidden");
  $("userAvatar").innerHTML = state.data.user.photoThumbData?'<img src="'+h(state.data.user.photoThumbData)+'" alt="'+h(state.data.user.name)+'">':h(state.data.user.name.charAt(0).toUpperCase());
  $("adminNav").classList.toggle("hidden", !isAdmin());
  all(".family-admin-only").forEach(function(el){el.classList.toggle("hidden",!isAdmin());});
  all(".tradition-admin-only").forEach(function(el){el.classList.toggle("hidden",!isAdmin());});
  $("manageExpenseCategoriesQuick").classList.toggle("hidden", !isAdmin());
  $("createMajorPlan").classList.toggle("hidden", !isAdmin());
  if (!isAdmin() && state.view === "admin") goTo("home");
  applyAccessUI();
  syncMobileDockSelection(state.view);
  populateFilters();
  renderView(state.view);
  renderNotifications();
}
function renderView(view) {
  if (!state.data) return;
  if (view === "home") renderHome();
  if (view === "expenses") { renderMajorPlans(); renderExpenses(); renderRecurringExpenses(); }
  if (view === "budget") renderSmartBudgetPlanner();
  if (view === "income") renderIncome();
  if (view === "targets") renderTargets();
  if (view === "dates") { renderDates(); loadActivitiesJournal().then(renderDates).catch(function(){}); }
  if (view === "calendar") { renderCalendar(); loadActivitiesJournal().then(renderCalendar).catch(function(){}); }
  if (view === "activities") renderActivitiesJournal();
  if (view === "photos") renderPhotos();
  if (view === "experiences") renderExperiences();
  if (view === "diary") renderDiary();
  if (view === "family") renderFamilyTree();
  if (view === "admin" && isAdmin()) renderAdmin();
  scheduleInterfaceReveal(view);
}
function applyAccessUI() {
  all("[data-module]").forEach(function (el) { el.classList.toggle("hidden", !hasModuleAccess(el.dataset.module)); });
  $("smartBudgetNav").classList.toggle("hidden", !smartBudgetPlannerVisible());
  if (state.view === "budget" && !smartBudgetPlannerVisible()) goTo("home");
  renderFamilyFinancialReport();
  renderHomeActionCentre();
  if(!hasModuleAccess("TARGETS"))clearTargetPortfolio(true);
  if (viewModules[state.view] && !hasModuleAccess(viewModules[state.view])) goTo("home");
  renderNotifications();
}
function populateFilters() {
  fillMemberFilter($("incomeMemberFilter")); fillMemberFilter($("diaryWriterFilter"));
  fillExpenseMemberFilter($("expenseMemberFilter"));
  fillMemberFilter($("expensePayerFilter"));
  $("expensePayerFilter").options[0].textContent="Any payer";
  fillExpenseCostFilter($("expenseCostFilter"));
  const recipients = Array.from(new Set(state.data.expenses.map(function (x) { return normalizeExpense(x).sentTo; }).filter(Boolean))).sort();
  const accounts = Array.from(new Set(state.data.expenses.map(function (x) { return normalizeExpense(x).fromAccount; }).filter(Boolean))).sort();
  const categories = Array.from(new Set(activeExpenseCategories().map(function (category) { return category.name; }).concat(state.data.expenses.map(function (x) { return normalizeExpense(x).category; })).filter(Boolean)));
  const configuredSubcategories = activeExpenseCategories().reduce(function (list, category) { return list.concat((category.subcategories || []).filter(function (subcategory) { return subcategory.active !== false; }).map(function (subcategory) { return subcategory.name; })); }, []);
  const subcategories = Array.from(new Set(configuredSubcategories.concat(state.data.expenses.map(function (x) { return normalizeExpense(x).subcategory; })).filter(Boolean)));
  const incomeCats = Array.from(new Set(state.data.income.map(function (x) { return x.category; }))).sort();
  fillOptions($("expenseSendToFilter"), recipients, "All recipients"); fillOptions($("expenseAccountFilter"), accounts, "All accounts"); fillOptions($("expenseCategoryFilter"), categories, "All categories"); fillOptions($("expenseSubcategoryFilter"), subcategories, "All subcategories"); fillOptions($("incomeCategoryFilter"), incomeCats, "All categories");
  const currentPlanFilter=$("expenseMajorPlanFilter").value; $("expenseMajorPlanFilter").innerHTML='<option value="">All major plans</option>'+(state.data.majorPlans||[]).map(function(plan){return '<option value="'+h(plan.id)+'">'+h(plan.name)+(String(plan.status||"ACTIVE").toUpperCase()==="ARCHIVED"?' · Archived':'')+'</option>';}).join(""); if(majorPlanById(currentPlanFilter))$("expenseMajorPlanFilter").value=currentPlanFilter;
  syncExpensePhaseFilter("expenseMajorPlanFilter","expensePhaseFilter");
  fillExpenseCategorySelect($("expenseCategory"), $("expenseCategory").value); fillExpenseCategorySelect($("recurringExpenseCategory"), $("recurringExpenseCategory").value);
  fillMajorPlanLinkSelects($("expenseMajorPlan"),$("expenseMajorPlanPhase"),$("expenseMajorPlan").value,$("expenseMajorPlanPhase").value,false); fillMajorPlanLinkSelects($("recurringExpenseMajorPlan"),$("recurringExpenseMajorPlanPhase"),$("recurringExpenseMajorPlan").value,$("recurringExpenseMajorPlanPhase").value,false);
  fillMemberSelect($("incomeReceivedBy"), $("incomeReceivedBy").value || state.data.user.id); fillMemberSelect($("targetOwner"), $("targetOwner").value || state.data.user.id, true); fillMemberSelect($("expenseMember"), $("expenseMember").value || "ALL", true); fillMemberSelect($("recurringExpenseMember"), $("recurringExpenseMember").value || "ALL", true);
  renderRecipientChecks([]); renderRecurringRecipientChecks([]);
  const years = Array.from(new Set(state.data.experiences.map(function (x) { return String(x.experienceDate).slice(0,4); }))).filter(Boolean).sort().reverse(); const selectedYear = $("experienceYear").value; fillOptions($("experienceYear"), years, "All years"); $("experienceYear").value = years.indexOf(selectedYear) >= 0 ? selectedYear : "";
}
function fillOptions(select, values, allLabel) { const current = select.value; select.innerHTML = '<option value="">' + h(allLabel) + "</option>" + values.map(function (x) { return '<option value="' + h(x) + '">' + h(x) + "</option>"; }).join(""); if (values.indexOf(current) >= 0) select.value = current; }
function fillMemberSelect(select, selected, allowAll) { select.innerHTML = (allowAll ? '<option value="ALL">Whole family</option>' : "") + state.data.members.map(function (m) { return '<option value="' + h(m.id) + '">' + h(m.name) + "</option>"; }).join(""); select.value = selected || (allowAll ? "ALL" : state.data.user.id); }
function fillMemberFilter(select) { const current = select.value; select.innerHTML = '<option value="">All family members</option>' + state.data.members.map(function (m) { return '<option value="' + h(m.id) + '">' + h(m.name) + "</option>"; }).join(""); select.value = current; }
function fillExpenseMemberFilter(select) { const current=select.value; select.innerHTML='<option value="">All members</option><option value="ALL">Whole family</option>'+state.data.members.map(function(m){return '<option value="'+h(m.id)+'">'+h(m.name)+'</option>';}).join(""); if(current==="ALL"||memberById(current))select.value=current; }
function renderRecipientChecks(selected) { if (!state.data) return; $("recipientChecks").innerHTML = state.data.members.map(function (m) { return '<label class="check-row"><input type="checkbox" name="dateRecipient" value="' + h(m.id) + '" ' + (selected.indexOf(m.id) >= 0 ? "checked" : "") + "> " + h(m.name) + "</label>"; }).join(""); }
function renderRecurringRecipientChecks(selected) { if (!state.data) return; $("recurringRecipientChecks").innerHTML = state.data.members.map(function (m) { return '<label class="check-row"><input type="checkbox" name="recurringRecipient" value="' + h(m.id) + '" ' + (selected.indexOf(m.id) >= 0 ? "checked" : "") + "> " + h(m.name) + "</label>"; }).join(""); }

// Home finance uses only records accessible to the account; never infer a hidden total.
function familyFinanceCents(value) {
  if(value===null||value===undefined||typeof value==="boolean"||String(value).trim()==="")return null;
  const amount=Number(value),cents=Math.round(amount*100);
  return Number.isFinite(amount)&&Number.isSafeInteger(cents)?cents:null;
}
function buildFamilyFinanceOverview(data,access,today) {
  today=expenseAnalysisDate(today);if(!today)return null;
  const monthStart=today.slice(0,7)+"-01",yearStart=today.slice(0,4)+"-01";
  const end=new Date(today+"T00:00:00Z");end.setUTCDate(end.getUTCDate()+30);
  const dueEnd=end.toISOString().slice(0,10);
  const result={today:today,dueEnd:dueEnd,invalid:0,income:null,spend:null,net:null,targets:null,due:null,monthExpenses:[]};
  function summarize(records,expenses) {
    const totals={month:0,year:0,count:0};
    (records||[]).forEach(function(raw){
      const item=expenses?normalizeExpense(raw):raw;
      if(expenses&&item.status!=="PAID")return;
      const date=expenseAnalysisDate(item.date),cents=familyFinanceCents(item.amount);
      if(!date){result.invalid++;return;}
      if(date<yearStart||date>today)return;
      if(cents===null){result.invalid++;return;}
      totals.year+=cents;
      if(date>=monthStart){totals.month+=cents;totals.count++;if(expenses)result.monthExpenses.push(item);}
    });return totals;
  }
  if(access.income)result.income=summarize(data.income,false);
  if(access.expenses)result.spend=summarize(data.expenses,true);
  if(result.income&&result.spend)result.net={month:result.income.month-result.spend.month,year:result.income.year-result.spend.year};
  if(access.targets){
    result.targets={goal:0,saved:0,count:0};
    (data.targets||[]).forEach(function(item){
      const goal=familyFinanceCents(item.targetAmount),saved=familyFinanceCents(item.currentAmount);
      if(goal===null||goal<=0||saved===null||saved<0){result.invalid++;return;}
      result.targets.goal+=goal;result.targets.saved+=saved;result.targets.count++;
    });
  }
  if(access.expenses){
    result.due={upcoming:0,upcomingCount:0,overdue:0,overdueCount:0};
    (data.recurringExpenses||[]).forEach(function(item){
      if(!recurringIsActive(item))return;
      const date=expenseAnalysisDate(item.nextDueDate),amount=familyFinanceCents(item.estimatedAmount);
      if(!date){result.invalid++;return;}
      if(date>dueEnd)return;
      if(amount===null||amount<0){result.invalid++;return;}
      const side=date<today?"overdue":"upcoming";
      result.due[side]+=amount;result.due[side+"Count"]++;
    });
  }
  return result;
}
function renderFamilyFinanceOverview() {
  const access={income:hasModuleAccess("INCOME"),expenses:hasModuleAccess("EXPENSES"),targets:hasModuleAccess("TARGETS")};
  const result=buildFamilyFinanceOverview(state.data,access,todayIso());
  const format=function(cents){return money(cents/100);};
  const set=function(id,value){$(id).textContent=value;};
  $("familyFinanceOverview").classList.toggle("hidden",!result||!(access.income||access.expenses||access.targets));
  if(!result)return [];
  set("familyFinancePeriod","Month to date · "+formatEnglishDate(result.today));
  function renderFlow(flow,monthId,countId,yearId){
    set(monthId,flow?format(flow.month):"—");
    set(countId,flow?plural(flow.count,"entry","entries"):"");
    set(yearId,flow?"Year to date: "+format(flow.year):"");
  }
  renderFlow(result.income,"monthIncome","monthIncomeCount","yearIncome");
  renderFlow(result.spend,"monthSpend","monthExpenseCount","yearSpend");
  $("financeNetCard").classList.toggle("hidden",!result.net);
  set("financeNet",result.net?format(result.net.month):"—");
  set("yearNet",result.net?"Year to date: "+format(result.net.year):"");
  $("financeNet").classList.toggle("negative",!!result.net&&result.net.month<0);
  $("financeNet").classList.toggle("positive",!!result.net&&result.net.month>0);
  const target=result.targets,percentage=target&&target.goal?Math.round(target.saved/target.goal*100):0,pct=Math.max(0,Math.min(100,percentage));
  set("targetProgress",target&&target.count?percentage+"%":"—");
  set("targetCaption",target&&target.count?format(target.saved)+" / "+format(target.goal)+" · "+plural(target.count,"target"):(target?"No recorded targets":""));
  $("financeGoalProgress").classList.toggle("hidden",!target||!target.count);
  $("financeGoalProgress").setAttribute("aria-valuenow",String(pct));
  $("financeGoalBar").style.width=pct+"%";
  const due=result.due;
  set("financeUpcomingDue",due?format(due.upcoming):"—");
  set("financeDueCount",due?plural(due.upcomingCount,"payment")+" · estimated":"");
  set("financeOverdue",due?"Overdue: "+format(due.overdue)+" ("+due.overdueCount+")":"");
  $("financeOverdue").classList.toggle("negative",!!due&&due.overdueCount>0);
  const notes=["Recorded entries only; not a bank balance."];
  if(access.expenses)notes.push("Planned expenses excluded. Payment estimates use each active schedule’s next due date.");
  if(result.invalid)notes.push(plural(result.invalid,"record")+" with invalid data excluded.");
  set("familyFinanceNote",notes.join(" "));
  return result.monthExpenses;
}

// The home queue is derived only from loaded, permitted records. No mutation or inferred bank balance.
function buildHomeActionQueue(data,access,today,planFor){
  today=expenseAnalysisDate(today);
  if(!data||!today)return null;
  const end=new Date(today+"T00:00:00Z");end.setUTCDate(end.getUTCDate()+7);
  const through=end.toISOString().slice(0,10),payments=[],work=[];
  function add(list,row){
    const date=expenseAnalysisDate(row.date);if(!date||date>through)return;
    const days=Math.round((Date.parse(date+"T00:00:00Z")-Date.parse(today+"T00:00:00Z"))/86400000);
    list.push({...row,date,days,bucket:days<0?"overdue":days===0?"today":"soon"});
  }
  if(access.expenses){
    (data.expenses||[]).forEach(raw=>{
      if(!raw||!raw.id)return;
      const e=normalizeExpense(raw);if(e.status!=="PLANNED")return;
      const amount=familyFinanceCents(e.amount);
      add(payments,{key:"planned:"+e.id,id:e.id,type:"planned",title:String(e.reason||e.sentTo||"Planned expense"),date:e.date,amount:amount!==null&&amount>0?amount:null,projectId:e.majorPlanId||"",phaseId:e.majorPlanPhaseId||"",record:raw});
    });
    (data.recurringExpenses||[]).forEach(r=>{
      if(!r||!r.id||!recurringIsActive(r))return;
      const amount=familyFinanceCents(r.estimatedAmount);
      add(payments,{key:"recurring:"+r.id,id:r.id,type:"recurring",title:String(r.title||"Regular bill"),date:r.nextDueDate,amount:amount!==null&&amount>0?amount:null,projectId:r.majorPlanId||"",phaseId:r.majorPlanPhaseId||"",record:r});
    });
  }
  if(access.targets){
    (data.targets||[]).forEach(target=>{
      if(!target||!target.id||String(target.category||"").trim().toLowerCase()==="savings")return;
      const plan=planFor(target);if(!plan||plan.status==="COMPLETED")return;
      const phases=Array.isArray(plan.phases)?plan.phases:[];
      if(!phases.length){
        add(work,{key:"target:"+target.id,id:target.id,type:"target",title:String(target.title||"Project"),projectTitle:String(target.title||"Project"),date:target.dueDate,progress:null,record:target});
        return;
      }
      // A sub-project is counted once using its earliest unfinished task or its own deadline.
      phases.forEach((p,index)=>{
        if(p.status==="COMPLETED")return;
        const dates=[];
        const phaseDate=expenseAnalysisDate(p.dueDate);
        if(phaseDate)dates.push({date:phaseDate,task:""});
        (p.tasks||[]).forEach(t=>{const date=expenseAnalysisDate(t.dueDate);if(t.status!=="COMPLETED"&&date)dates.push({date,task:t.title||"Work item"});});
        dates.sort((a,b)=>a.date.localeCompare(b.date));
        if(!dates.length)return;
        add(work,{key:"phase:"+target.id+":"+index,id:target.id,type:"phase",phaseIndex:index,title:String(p.title||"Sub-project"),projectTitle:String(target.title||"Project"),task:dates[0].task,date:dates[0].date,progress:Math.max(0,Math.min(99,Math.round(Number(p.progress)||0))),record:target});
      });
      // An overdue overall project deadline is useful even when phases lack their own dates.
      // Do not add it when a work row for this project already represents the deadline queue.
      if(!work.some(r=>r.id===target.id))add(work,{key:"target:"+target.id,id:target.id,type:"target",title:String(target.title||"Project"),projectTitle:String(target.title||"Project"),date:target.dueDate,progress:null,record:target});
    });
  }
  const sort=(a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title)||a.key.localeCompare(b.key);
  payments.sort(sort);work.sort(sort);
  return {today,through,payments,work};
}
function homeActionModel(){
  if(!state.data)return null;
  return buildHomeActionQueue(state.data,{expenses:hasModuleAccess("EXPENSES"),targets:hasModuleAccess("TARGETS")},todayIso(),targetPlanFor);
}
function clearHomeActionCentre(reset){
  const panel=$("homeActionCentre");if(!panel)return;
  panel.classList.add("hidden");panel.dataset.today="";
  ["homeActionTabs","homeActionFilters","homeActionList","homeActionPeriod","homeActionNote","homeActionCount"].forEach(id=>$(id).replaceChildren());
  $("homeActionMore").classList.add("hidden");
  if(reset){state.homeActionKind="";state.homeActionFilter="all";state.homeActionLimit=4;}
}
function renderHomeActionCentre(){
  const model=homeActionModel(),panel=$("homeActionCentre");
  if(!panel)return;
  const kinds=[];
  if(state.data&&hasModuleAccess("EXPENSES"))kinds.push(["payments","Payments"]);
  if(state.data&&hasModuleAccess("TARGETS"))kinds.push(["work","Project work"]);
  if(!model||!kinds.length){clearHomeActionCentre(true);if(model)panel.dataset.today=model.today;return;}
  panel.classList.remove("hidden");panel.dataset.today=model.today;
  panel.classList.toggle("all-clear",model.payments.length+model.work.length===0);
  if(!kinds.some(k=>k[0]===state.homeActionKind)){state.homeActionKind=kinds[0][0];state.homeActionFilter="all";state.homeActionLimit=4;}
  const selected=state.homeActionKind,rows=model[selected],past=rows.filter(r=>r.bucket==="overdue").length,today=rows.filter(r=>r.bucket==="today").length,soon=rows.filter(r=>r.bucket==="soon").length;
  const filter=state.homeActionFilter,visible=rows.filter(r=>filter==="all"||r.bucket===filter),limit=Math.max(4,state.homeActionLimit||4);
  $("homeActionPeriod").textContent="Overdue and due by "+formatEnglishDate(model.through);
  const overdueCount=model.payments.filter(r=>r.bucket==="overdue").length+model.work.filter(r=>r.bucket==="overdue").length;
  $("homeActionCount").textContent=overdueCount?plural(overdueCount,"overdue item","overdue items"):"No overdue items";
  $("homeActionCount").classList.toggle("is-overdue",overdueCount>0);
  $("homeActionTabs").innerHTML=kinds.map(([key,label])=>'<button type="button" data-home-kind="'+h(key)+'" aria-pressed="'+(key===selected)+'"><span>'+h(label)+'</span><b>'+model[key].length+'</b></button>').join("");
  $("homeActionFilters").innerHTML=[["all","All",rows.length],["overdue","Overdue",past],["today","Today",today],["soon","Next 7 days",soon]].map(([key,label,count])=>'<button type="button" class="home-action-filter-'+key+'" data-home-filter="'+key+'" aria-pressed="'+(key===filter)+'"><strong>'+count+'</strong><small>'+label+'</small></button>').join("");
  $("homeActionList").innerHTML=visible.length?visible.slice(0,limit).map(r=>{
    const payment=r.type==="planned"||r.type==="recurring",editable=mayDelete(r.record),project=payment&&r.projectId?majorPlanName(r.projectId):"",phase=payment&&r.phaseId?majorPlanPhaseName(r.phaseId):"";
    const caption=payment?(r.type==="recurring"?"Regular bill · estimate":"Planned payment")+(project?" · "+project+(phase?" / "+phase:""):""):r.type==="phase"?r.projectTitle+(r.task?" · "+r.task:""):"Project deadline";
    const due=r.days<0?Math.abs(r.days)+"d overdue":r.days===0?"Due today":r.days===1?"Tomorrow":r.days+"d left";
    const value=payment?(r.amount===null?"Confirm amount":money(r.amount/100)):r.progress===null?"":r.progress+"% done";
    const action=payment?(editable?'<button type="button" class="home-action-launch" data-home-open="'+h(r.key)+'">Review &amp; pay</button>':'<span class="home-action-readonly">View only</span>'):'<button type="button" class="home-action-launch" data-home-open="'+h(r.key)+'">Review work</button>';
    return '<article class="home-action-row tone-'+r.bucket+'"><div class="home-action-copy"><strong>'+h(r.title)+'</strong><small>'+h(caption)+'</small><div class="home-action-deadline"><span>'+h(due)+'</span><time datetime="'+h(r.date)+'">'+h(formatEnglishDate(r.date))+'</time></div></div><div class="home-action-side">'+(value?'<strong>'+h(value)+'</strong>':"")+action+'</div></article>';
  }).join(""):'<p class="home-action-empty">No '+(filter==="all"?"overdue or upcoming ":filter==="overdue"?"overdue ":filter==="today"?"due today ":"upcoming ")+(selected==="payments"?"payments":"work items")+' in the loaded records.</p>';
  if(panel.classList.contains("all-clear"))$("homeActionList").innerHTML='<p class="home-action-empty">No overdue or upcoming items in the loaded records.</p>';
  $("homeActionNote").textContent=panel.classList.contains("all-clear")?"Based on the records available to your account.":selected==="payments"?"Planned entries and recurring estimates are separate; nothing is marked paid until you confirm.":"Earliest unfinished work deadline per sub-project."+(!targetPlansSynced()?" Unsynced work plans are device-only.":"");
  const more=$("homeActionMore");more.classList.toggle("hidden",visible.length<=4);more.setAttribute("aria-expanded",String(limit>4));more.textContent=limit>4?"Show fewer":"Show "+(visible.length-4)+" more";
}
function handleHomeActionClick(event){
  if(!state.data)return;
  const tab=event.target.closest("[data-home-kind]"),filter=event.target.closest("[data-home-filter]"),open=event.target.closest("[data-home-open]");
  if(tab){state.homeActionKind=tab.dataset.homeKind;state.homeActionFilter="all";state.homeActionLimit=4;renderHomeActionCentre();return;}
  if(filter){state.homeActionFilter=filter.dataset.homeFilter;state.homeActionLimit=4;renderHomeActionCentre();return;}
  if(event.target.closest("#homeActionMore")){const model=homeActionModel();if(!model)return;state.homeActionLimit=state.homeActionLimit>4?4:model[state.homeActionKind].length;renderHomeActionCentre();return;}
  if(!open)return;
  const model=homeActionModel();if(!model)return;
  const row=model.payments.concat(model.work).find(r=>r.key===open.dataset.homeOpen);
  if(!row){renderHomeActionCentre();return toast("This item has changed. Review the refreshed list.","error");}
  if(row.type==="planned"||row.type==="recurring"){
    if(!hasModuleAccess("EXPENSES")||!mayDelete(row.record))return;
    if(row.type==="planned")openPlannedPayment(row.id);else openRecurringPayment(row.id);
  }else if(hasModuleAccess("TARGETS")){
    openProjectReview(row.id);if(row.type==="phase")showProjectReviewTab("work");
  }
}

function renderHome() {
  renderHomeActionCentre();
  const monthExpenses=renderFamilyFinanceOverview();
  renderFamilyFinancialReport();
  const upcoming = upcomingDates(30);
  const greetingParts = dateTimeParts(new Date()); let hour = Number(greetingParts.hour) || 0; if (String(greetingParts.dayPeriod).toUpperCase() === "PM" && hour < 12) hour += 12; if (String(greetingParts.dayPeriod).toUpperCase() === "AM" && hour === 12) hour = 0; const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  $("welcomeHeading").textContent = greeting + ", " + state.data.user.name.split(" ")[0] + ".";
  renderParentsPortrait();
  $("reminderCount").textContent = plural(state.data.importantDates.length, "reminder"); $("upcomingCount").textContent = upcoming.length + " in next 30 days"; $("photoCount").textContent = plural(state.data.photos.length, "photo"); $("experienceCount").textContent = plural(state.data.experiences.length, "story", "stories");
  renderFamilyMembers(); renderCategoryBars(monthExpenses); renderUpcoming(upcoming); renderActivity();
}
function buildFamilyFinancialReport(data,access,mode,selection,today) {
  const ranges=expenseAnalysisRanges(mode,selection,today);
  if(!ranges||!(access.income||access.expenses))return null;
  const y=Number(selection.slice(0,4)),monthCount=y===Number(today.slice(0,4))?Number(today.slice(5,7)):12;
  const trendEnd=y===Number(today.slice(0,4))?today:expenseAnalysisIso(y,12,31);
  const trend=Array.from({length:monthCount},(_,i)=>({label:new Date(Date.UTC(y,i,1)).toLocaleString("en-GB",{month:"short",timeZone:"UTC"}),income:0,spend:0}));
  const result={ranges,today,year:y,trend,income:access.income?0:null,spend:access.expenses?0:null,net:null,invalid:0,categories:[],members:[],budget:null,payments:null};
  const categories=new Map(),members=new Map(),monthEnd=ranges.current.to.slice(0,7)+"-"+String(expenseAnalysisMonthDays(Number(ranges.current.to.slice(0,4)),Number(ranges.current.to.slice(5,7)))).padStart(2,"0");
  const within=(date,range)=>date>=range.from&&date<=range.to;
  const mapRow=(map,key)=>{if(!map.has(key))map.set(key,{key,current:0,previous:0});return map.get(key);};
  function summarize(records,isExpense) {
    (records||[]).forEach(raw=>{
      if(!raw||typeof raw!=="object"){result.invalid++;return;}
      const item=isExpense?normalizeExpense(raw):raw,date=expenseAnalysisDate(item.date),cents=familyFinanceCents(item.amount);
      if(!date||cents===null){result.invalid++;return;}
      if(isExpense&&item.status==="PLANNED"){
        if(date>=ranges.current.from&&date<=monthEnd)result.budget.planned+=cents;
        return;
      }
      if(isExpense&&item.status!=="PAID")return;
      if(date>today)return;
      const key=isExpense?"spend":"income";
      if(date.slice(0,4)===String(y)&&date<=trendEnd)trend[Number(date.slice(5,7))-1][key]+=cents;
      const current=within(date,ranges.current),previous=within(date,ranges.previous);
      if(current)result[key]+=cents;
      if(isExpense&&(current||previous)){
        mapRow(categories,String(item.category||"Other"))[current?"current":"previous"]+=cents;
        mapRow(members,item.externalPayerName?"OTHER":(item.paidByMemberId||expenseMemberId(item)))[current?"current":"previous"]+=cents;
      }
    });
  }
  if(access.income)summarize(data.income,false);
  if(access.expenses){
    const monthly=familyFinanceCents(data.settings&&data.settings.monthlyExpenseBudget),months=ranges.yearly?ranges.months:1;
    result.budget={limit:monthly>0?monthly*months:null,planned:0};
    summarize(data.expenses,true);
    result.budget.paid=result.spend;
    result.categories=Array.from(categories.values()).sort((a,b)=>b.current-a.current||b.previous-a.previous||a.key.localeCompare(b.key));
    result.members=Array.from(members.values()).sort((a,b)=>b.current-a.current||b.previous-a.previous||a.key.localeCompare(b.key));
    const end=new Date(today+"T00:00:00Z");end.setUTCDate(end.getUTCDate()+30);
    const dueEnd=end.toISOString().slice(0,10);
    result.payments={through:dueEnd,overdue:[],upcoming:[]};
    (data.recurringExpenses||[]).forEach(item=>{
      if(!item||!recurringIsActive(item))return;
      const date=expenseAnalysisDate(item.nextDueDate),amount=familyFinanceCents(item.estimatedAmount);
      if(!date||amount===null||amount<0){result.invalid++;return;}
      if(date>dueEnd)return;
      result.payments[date<today?"overdue":"upcoming"].push({id:String(item.id||""),title:String(item.title||"Regular payment"),date,amount});
    });
    ["overdue","upcoming"].forEach(key=>result.payments[key].sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title)));
  }
  if(access.income&&access.expenses)result.net=result.income-result.spend;
  return result;
}
function familyReportMarkup(result,printing=false) {
  const moneyText=cents=>h(money(cents/100)),hasIncome=result.income!==null,hasSpend=result.spend!==null,hasNet=result.net!==null;
  const signed=cents=>cents<0?"fr-negative":cents>0?"fr-positive":"";
  const card=(label,value,cls="")=>'<div class="fr-kpi"><small>'+label+'</small><strong class="'+cls+'">'+moneyText(value)+'</strong></div>';
  const period='<div class="fr-context"><b>'+h(expenseAnalysisRangeLabel(result.ranges.current))+'</b><span>Previous: '+h(expenseAnalysisRangeLabel(result.ranges.previous))+'</span></div>';
  let output=period+'<div class="fr-kpis">'+(hasIncome?card("Recorded income",result.income):"")+(hasSpend?card("Paid expenditure",result.spend):"")+(hasNet?card("Net cash flow",result.net,signed(result.net)):"")+'</div>';
  const b=result.budget;
  if(b){
    const used=b.limit?Math.round(b.paid/b.limit*100):0;
    const committed=b.paid+b.planned;
    const status=b.limit===null?"Budget not configured":b.paid>b.limit?"Paid spending above budget":committed>b.limit?"Paid + planned exceeds budget":"Within budget";
    output+='<section class="fr-section"><h4>Budget utilisation</h4><div class="fr-budget '+(b.limit!==null&&committed>b.limit?"fr-alert":"")+'"><b>'+h(status)+'</b>'+(b.limit===null?"":'<span>'+h(used)+"% of "+moneyText(b.limit)+'</span><div class="fr-track" role="progressbar" aria-label="Budget used" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.max(0,Math.min(100,used))+'"><i style="width:'+Math.max(0,Math.min(100,used))+'%"></i></div>')+'<span>Paid '+moneyText(b.paid)+' · Planned '+moneyText(b.planned)+' · Combined '+moneyText(committed)+'</span>'+(b.limit===null?"":'<span>Remaining after paid: '+moneyText(b.limit-b.paid)+'</span>')+'</div></section>';
  }
  const trendValues=result.trend.map(row=>hasNet?row.income-row.spend:hasIncome?row.income:row.spend),max=Math.max(1,...trendValues.map(Math.abs));
  output+='<section class="fr-section"><h4>'+h(result.year)+' · '+(hasNet?"Monthly net cash flow":hasIncome?"Monthly income":"Monthly paid expenditure")+'</h4><div class="fr-trend">'+result.trend.map((row,i)=>'<div class="fr-trend-row"><span>'+h(row.label)+'</span><div class="fr-chart-track"><i class="'+(trendValues[i]<0?"fr-bar-negative":"")+'" style="width:'+Math.min(100,Math.abs(trendValues[i])/max*100)+'%"></i></div><b class="'+signed(trendValues[i])+'">'+moneyText(trendValues[i])+'</b></div>').join("")+'</div></section>';
  function comparison(rows,title,name){
    return '<section class="fr-section"><h4>'+title+'</h4>'+(rows.length?'<div class="fr-table-wrap"><table class="fr-table"><thead><tr><th scope="col">'+(title==="Category spending"?"Category":"Attributed to")+'</th><th scope="col">Selected</th><th scope="col">Previous</th></tr></thead><tbody>'+rows.map(row=>'<tr><th scope="row">'+h(name(row.key))+'</th><td>'+moneyText(row.current)+'</td><td>'+moneyText(row.previous)+'</td></tr>').join("")+'</tbody></table></div>':'<p>No paid records in these periods.</p>')+'</section>';
  }
  if(hasSpend)output+='<div class="fr-comparisons">'+comparison(result.categories,"Category spending",key=>key)+comparison(result.members,"Expenditure by payer",key=>key==="OTHER"?"External / unspecified":memberName(key))+'</div>';
  if(result.payments){
    const p=result.payments;
    output+='<section class="fr-section"><h4>Payment calendar · today through '+h(formatEnglishDate(p.through))+'</h4><p class="fr-subtle">Next scheduled date only; includes outstanding overdue payments. Estimates, not recorded transactions.</p>';
    ["overdue","upcoming"].forEach(group=>{
      const rows=p[group],label=group==="overdue"?"Overdue":"Next 30 days",filter=group.toUpperCase(),total=rows.reduce((sum,row)=>sum+row.amount,0);
      output+='<div class="fr-pay-heading '+(group==="overdue"&&rows.length?"fr-negative":"")+'"><b>'+label+' · '+rows.length+' · '+moneyText(total)+'</b>'+(!printing&&rows.length?'<button type="button" class="text-button" data-finance-payment-filter="'+filter+'">Open list ›</button>':"")+'</div>';
      if(rows.length)output+='<div class="fr-pay-list">'+rows.map(row=>'<div class="fr-pay-row"><time datetime="'+h(row.date)+'">'+h(formatEnglishDate(row.date))+'</time><span>'+h(row.title)+'</span><b>'+moneyText(row.amount)+'</b></div>').join("")+'</div>';
      else output+='<p class="fr-subtle">None</p>';
    });
    output+='</section>';
  }
  return output+'<p class="fr-subtle">Only records available to this account. '+(hasNet?'Net cash flow is recorded income minus paid expenditure, not a bank balance. ':'')+(hasSpend?'The configured monthly budget is applied to each selected month, including historical periods. Member totals use each expense’s recorded member, not split shares. ':'')+'Current periods stop at today; prior comparison uses the matching cutoff.'+(result.invalid?' '+result.invalid+' invalid records excluded.':'')+'</p>';
}
function getFamilyReport() {
  if(!state.data)return null;
  const mode=$("familyReportMode").value,selection=mode==="year"?$("familyReportYear").value:$("familyReportMonth").value;
  return buildFamilyFinancialReport(state.data,{income:hasModuleAccess("INCOME"),expenses:hasModuleAccess("EXPENSES")},mode,selection,todayIso());
}
function renderFamilyFinancialReport() {
  const panel=$("familyFinancialReport"),content=$("familyReportContent"),allowed=state.data&&(hasModuleAccess("INCOME")||hasModuleAccess("EXPENSES"));
  panel.classList.toggle("hidden",!allowed);
  if(!allowed||!panel.open){content.replaceChildren();$("familyReportPrint").disabled=true;return;}
  const year=todayIso().slice(0,4),yearly=$("familyReportMode").value==="year";
  $("familyReportMonth").max=currentMonth();$("familyReportYear").max=year;
  if(!$("familyReportMonth").value)$("familyReportMonth").value=currentMonth();
  if(!$("familyReportYear").value)$("familyReportYear").value=year;
  $("familyReportMonthField").classList.toggle("hidden",yearly);$("familyReportYearField").classList.toggle("hidden",!yearly);
  const result=getFamilyReport();
  $("familyReportPrint").disabled=!result;
  content.innerHTML=result?familyReportMarkup(result):'<p>Choose a valid month or year.</p>';
}
function openFinancePayments(filter="") {
  if(!state.data||!hasModuleAccess("EXPENSES"))return;
  goTo("expenses");
  setExpenseWorkspace("regular");
  $("recurringStatusFilter").value=filter;
  $("recurringSearch").value="";
  const panel=document.querySelector(".recurring-panel"),button=panel&&panel.querySelector(".section-collapse-button");
  if(panel&&button&&panel.classList.contains("section-collapsed"))toggleExpenseSection(button);
  renderRecurringExpenses();
  if(panel)setTimeout(()=>panel.scrollIntoView({block:"start",behavior:prefersReducedMotion()?"auto":"smooth"}),100);
}
function printFamilyFinancialReport() {
  const result=getFamilyReport();if(!result)return;
  const win=window.open("","familyFinancialReportPrint","width=900,height=750");
  if(!win)return toast("Allow pop-ups to open the financial report.","error");
  const family=state.data.settings.familyName||"Our Family Hub";
  win.document.open();win.document.write('<!doctype html><html lang="en"><meta charset="utf-8"><title>Family financial report</title><style>@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#25243b;margin:16px}h1{font-size:21px}h4{margin:10px 0 5px;font-size:13px}.fr-context span,.fr-budget span{display:block}.fr-kpis{display:flex;gap:8px;margin:12px 0}.fr-kpi{flex:1;border:1px solid #bbb;padding:8px}.fr-kpi small,.fr-kpi strong{display:block}.fr-kpi strong{font-size:15px}.fr-section{margin:8px 0}.fr-trend-row,.fr-pay-row{display:grid;grid-template-columns:1fr 2fr 1fr;gap:8px;border-bottom:1px solid #ddd;padding:3px}.fr-trend-row b,.fr-pay-row b{text-align:right}.fr-chart-track{background:#eee;height:8px;align-self:center}.fr-chart-track i{display:block;background:#5874c9;height:8px}.fr-chart-track .fr-bar-negative{background:#a51f2c}.fr-negative{color:#a51f2c}.fr-positive{color:#087b47}.fr-table{width:100%;border-collapse:collapse}.fr-table th,.fr-table td{padding:5px;border-bottom:1px solid #bbb;text-align:right}.fr-table th:first-child{text-align:left}.fr-subtle{font-size:10px;color:#555}.fr-pay-heading{font-weight:bold;margin-top:8px}.fr-budget{border:1px solid #aaa;padding:8px}.fr-alert{border-color:#a51f2c}tr,.fr-pay-row,.fr-trend-row{break-inside:avoid}thead{display:table-header-group}@media print{body{margin:0}button{display:none}}</style><button onclick="window.print()">Print / Save as PDF</button><h1>'+h(family)+' · Financial report</h1>'+familyReportMarkup(result,true)+'</html>');win.document.close();try{win.opener=null;}catch(error){}
}

function parentsPortraitCaption() { return String(state.data && state.data.settings && state.data.settings.parentsPortraitCaption || "Our roots, our strength."); }
function setParentsPortraitPreview(target, dataUrl) { target.innerHTML=dataUrl?'<img src="'+h(dataUrl)+'" alt="Parents portrait">':'<span>♡</span>'; }
function renderParentsPortrait() {
  const settings=state.data.settings||{},thumb=String(settings.parentsPortraitThumbData||"");
  setParentsPortraitPreview($("parentsPortraitImage"),thumb);
  $("parentsPortraitCard").classList.toggle("has-photo",!!thumb);
  $("parentsPortraitCaption").textContent=parentsPortraitCaption();
}
function renderFamilyMembers() { const members=state.data.members||[]; $("homeMemberCount").textContent=plural(members.length,"member"); $("homeMemberList").innerHTML=members.map(function(member){return '<span class="family-chip">'+memberAvatarMarkup(member.id,"small")+'<span>'+h(member.name||"Family member")+'</span></span>';}).join(""); }
function renderCategoryBars(items) {
  const totals = {}; items.forEach(function (x) { const expense = normalizeExpense(x); if (expense.status !== "PAID") return; const label = expense.category || "Other"; totals[label] = (totals[label] || 0) + Number(x.amount || 0); });
  const rows = Object.keys(totals).map(function (key) { return [key, totals[key]]; }).sort(function (a,b) { return b[1] - a[1]; }).slice(0,6); const max = rows.length ? rows[0][1] : 1;
  $("categoryBars").classList.toggle("empty-block", !rows.length); $("categoryBars").innerHTML = rows.length ? rows.map(function (row) { return '<div class="category-row"><span>' + h(row[0]) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + Math.max(4,row[1]/max*100) + '%"></div></div><strong>' + h(money(row[1])) + "</strong></div>"; }).join("") : "No expenditure added this month.";
}
function upcomingDates(days) { const reminders=state.data.importantDates.filter(function (x) { return Number(x.daysUntil) >= 0 && Number(x.daysUntil) <= days; }); const festivals=state.data.odiaFestivals.filter(function(x){return isOdiaKohinoorFestival(x)&&Number(x.daysUntil)>=0&&Number(x.daysUntil)<=days;}).map(function(x){return {id:x.id,title:odiaKohinoorFestivalName(x),eventType:"Odia festival",nextOccurrence:x.eventDate,daysUntil:x.daysUntil,automaticFestival:true};}); return reminders.concat(festivals).sort(function (a,b) { return Number(a.daysUntil)-Number(b.daysUntil); }); }
function renderUpcoming(items) {
  $("upcomingList").classList.toggle("empty-block", !items.length); $("upcomingList").innerHTML = items.length ? items.slice(0,5).map(function (x) { const p=dayParts(x.nextOccurrence); return '<div class="mini-item"><div class="mini-date"><strong>'+p.day+'</strong><span>'+p.month+'</span></div><p><strong>'+h(x.title)+'</strong><br><small>'+h(x.eventType)+' · '+(Number(x.daysUntil)===0?'Today':plural(Number(x.daysUntil),"day")+" away")+'</small></p></div>'; }).join("") : (state.data.importantDates.length ? plural(state.data.importantDates.length,"saved reminder")+" · none falls within the next 30 days. Use View all to see every reminder." : "No important dates have been added yet.");
}
function renderActivity() {
  let items = [];
  if(hasModuleAccess("EXPENSES"))state.data.expenses.slice(0,4).forEach(function (x) { const expense=normalizeExpense(x); items.push({date:x.createdAt,icon:expense.status==="PLANNED"?"◷":"₹",title:expense.reason||expense.sentTo,meta:(expense.status==="PLANNED"?"Preplanned ":"")+money(x.amount)+" · "+expense.category+" · "+memberName(x.createdBy)}); });
  if(hasModuleAccess("INCOME"))state.data.income.slice(0,3).forEach(function (x) { items.push({date:x.createdAt,icon:"↗",title:x.source,meta:money(x.amount)+" income · "+memberName(x.createdBy)}); });
  if(hasModuleAccess("PHOTOS"))state.data.photos.slice(0,3).forEach(function (x) { items.push({date:x.createdAt,icon:"▧",title:x.title,meta:"Photo shared by "+memberName(x.uploadedBy)}); });
  if(hasModuleAccess("DIARY"))state.data.diary.slice(0,3).forEach(function (x) { items.push({date:x.createdAt,icon:"☷",title:x.title,meta:"Diary by "+memberName(x.createdBy)}); });
  items.sort(function(a,b){return String(b.date).localeCompare(String(a.date));}); items=items.slice(0,7);
  $("activityList").classList.toggle("empty-block", !items.length); $("activityList").innerHTML = items.length ? items.map(function(x){return '<div class="activity-item"><span class="activity-icon">'+h(x.icon)+'</span><p><strong>'+h(x.title)+'</strong><br><small>'+h(x.meta)+'</small></p></div>';}).join("") : "Your family's latest additions will appear here.";
}

function normalizeExpense(item) { const entryType=String(item.entryType||"REGULAR").toUpperCase(); return Object.assign({}, item, { memberId:expenseMemberId(item), paidByMemberId:item.paidByMemberId||item.createdBy||item.paidBy||expenseMemberId(item), sharedWithIds:item.sharedWithIds||"", splitMethod:String(item.splitMethod||"PERSONAL").toUpperCase(), shareAmounts:item.shareAmounts||"", sentTo: item.sentTo || item.description || "", fromAccount: item.fromAccount || item.paymentMode || "", reason: item.reason || item.description || "", entryType: entryType, entrySource:String(item.entrySource||"DASHBOARD").toUpperCase(), submittedByName:String(item.submittedByName||""), externalPayerName:String(item.externalPayerName||""), category: item.category || (entryType==="OLD"?"Old expenditure":entryType==="RECURRING"?"Regular payment":"Other"), subcategory: item.subcategory || "General", status: String(item.status || (entryType==="PREPLANNED"?"PLANNED":"PAID")).toUpperCase() }); }
function projectRegisterTotals(projectId,phaseId) {
  const aggregate=state.data&&state.data.majorPlanFinancials;
  if(aggregate&&typeof aggregate==="object"){
    const project=aggregate[projectId]||{},row=phaseId===undefined?project:(project.phases||{})[phaseId]||{};
    return {paid:Number(row.paid||0)/100,planned:Number(row.planned||0)/100,count:Number(row.count||0)};
  }
  const entries=(state.data.expenses||[]).map(normalizeExpense).filter(item=>item.majorPlanId===projectId&&(phaseId===undefined||String(item.majorPlanPhaseId||"")===phaseId));
  return {paid:entries.filter(item=>item.status==="PAID").reduce((sum,item)=>sum+Math.round(Number(item.amount||0)*100),0)/100,planned:entries.filter(item=>item.status==="PLANNED").reduce((sum,item)=>sum+Math.round(Number(item.amount||0)*100),0)/100,count:entries.length};
}
function majorPlanTotals(plan) {
  const entries=(state.data.expenses||[]).map(normalizeExpense).filter(item=>item.majorPlanId===plan.id);
  const totals=projectRegisterTotals(plan.id),paid=totals.paid,planned=totals.planned,budget=Number(plan.proposedAmount||0);
  return {entries,paid,planned,budget,count:totals.count,remaining:budget-paid,committedRemaining:budget-paid-planned,pct:budget?Math.round(paid/budget*100):0};
}
function expenseRecordedAllocation(item) {
  const amount=Math.round(Number(item.amount||0)*100),payer=item.paidByMemberId;
  if(!Number.isSafeInteger(amount)||amount<=0)return {};
  if(item.externalPayerName||!payer||payer==="OTHER"||payer==="ALL")return null;
  if(item.splitMethod==="PERSONAL")return {[payer]:amount};
  const ids=[...new Set((Array.isArray(item.sharedWithIds)?item.sharedWithIds:String(item.sharedWithIds||"").split(",")).filter(Boolean))];
  if(ids.length<2)return null;
  if(item.splitMethod==="EQUAL")return allocateCostCents(amount,["EQUAL",ids]);
  if(item.splitMethod!=="CUSTOM")return null;
  const values=parseExpenseShares(item.shareAmounts),shares=Object.fromEntries(ids.map(id=>[id,Math.round(Number(values[id])*100)]));
  return Object.values(shares).every(n=>Number.isSafeInteger(n)&&n>=0)&&Object.values(shares).reduce((a,b)=>a+b,0)===amount?shares:null;
}
function expenseCostBorneLabel(item) {
  const shares=expenseRecordedAllocation(item);
  if(!shares)return "Review allocation";
  if(item.splitMethod==="PERSONAL")return expensePayerName(item)+" · no split";
  return Object.entries(shares).filter(([,n])=>n>0).map(([id,n])=>memberName(id)+" "+money(n/100)).join(" · ")||"No assigned share";
}
function projectResponsibilityModel(plan,phases,entries,memberIds,aggregatePaid) {
  const rows=new Map(),warnings=new Set();let unassignedBudget=0,unassignedPaid=0,loadedPaid=0;
  const row=id=>{if(!rows.has(id))rows.set(id,{id,budget:0,paid:0,cost:0});return rows.get(id);};
  const addBudget=(cents,phase)=>{
    if(!cents)return;
    const rule=resolveProjectCostRule(plan,phase,phases,memberIds);
    if(rule.error)warnings.add(rule.error);
    if(rule.rule[0]==="NONE"){unassignedBudget+=cents;return;}
    Object.entries(allocateCostCents(cents,rule.rule)).forEach(([id,n])=>row(id).budget+=n);
  };
  let budget=Math.max(0,Math.round(Number(plan.proposedAmount||0)*100));
  const active=phases.filter(p=>p.active!==false&&String(p.active).toUpperCase()!=="FALSE");
  const phaseTotal=active.reduce((n,p)=>n+Math.max(0,Math.round(Number(p.proposedAmount||0)*100)),0);
  // Overallocated phase budgets are not counted as an authoritative budget share.
  if(phaseTotal>budget){unassignedBudget=budget;warnings.add("Active sub-project budgets exceed the project budget; responsibility budgets are unassigned until corrected.");}
  else{active.forEach(p=>addBudget(Math.max(0,Math.round(Number(p.proposedAmount||0)*100)),p));addBudget(budget-phaseTotal,null);}
  entries.filter(e=>e.status==="PAID").forEach(e=>{
    const cents=Math.round(Number(e.amount||0)*100);if(!Number.isSafeInteger(cents)||cents<=0)return;loadedPaid+=cents;
    const shares=expenseRecordedAllocation(e),payer=e.paidByMemberId;
    if(e.externalPayerName||!payer||payer==="OTHER"||payer==="ALL"){unassignedPaid+=cents;return;}
    row(payer).paid+=cents;
    if(!shares){unassignedPaid+=cents;return;}
    Object.entries(shares).forEach(([id,n])=>row(id).cost+=n);
  });
  const partial=Math.abs(Math.round(aggregatePaid*100)-loadedPaid)>0;
  if(partial)warnings.add("Member payments below cover loaded expense records only; the register total includes additional or unavailable records.");
  if(unassignedPaid)warnings.add("Some paid records lack a complete member allocation. No balance is inferred for those amounts.");
  return {rows:[...rows.values()].sort((a,b)=>a.id.localeCompare(b.id)),unassignedBudget,unassignedPaid,partial,warnings:[...warnings]};
}
function projectResponsibilityTransfers(model) {
  if(model.partial||model.unassignedPaid)return [];
  const debtors=model.rows.filter(r=>r.cost>r.paid).map(r=>({id:r.id,n:r.cost-r.paid}));
  const creditors=model.rows.filter(r=>r.paid>r.cost).map(r=>({id:r.id,n:r.paid-r.cost}));
  const result=[];let i=0,j=0;
  while(i<debtors.length&&j<creditors.length){const n=Math.min(debtors[i].n,creditors[j].n);if(n>0)result.push({from:debtors[i].id,to:creditors[j].id,cents:n});debtors[i].n-=n;creditors[j].n-=n;if(!debtors[i].n)i++;if(!creditors[j].n)j++;}
  return result;
}
function projectResponsibilityMarkup(plan,print) {
  if(!plan)return "";
  const calc=majorPlanTotals(plan),phases=majorPlanPhases(plan.id,true);
  const rule=resolveProjectCostRule(plan,null,phases,projectRuleMemberIds()),model=projectResponsibilityModel(plan,phases,calc.entries,projectRuleMemberIds(),calc.paid);
  const asMoney=n=>h(money(n/100)),transfers=projectResponsibilityTransfers(model);
  return '<section class="project-responsibility-summary"><header><div><h4>Member-wise finances</h4><small>'+h(rule.error||costRuleLabel(rule.rule))+'</small></div>'+(!print&&isAdmin()&&String(plan.status||"ACTIVE").toUpperCase()==="ACTIVE"?'<button type="button" class="tiny-button" data-action="edit-major-plan" data-id="'+h(plan.id)+'">Edit sharing</button>':'')+'</header>'+
    (model.rows.length?'<div class="cost-table-scroll" tabindex="0" aria-label="Member contribution table"><table class="cost-member-table"><thead><tr><th>Member</th><th>Budget share</th><th>Paid</th><th>Cost share</th><th>Budget left*</th><th>Balance†</th></tr></thead><tbody>'+model.rows.map(r=>'<tr><th>'+h(memberName(r.id))+'</th><td>'+asMoney(r.budget)+'</td><td class="cost-paid">'+asMoney(r.paid)+'</td><td>'+asMoney(r.cost)+'</td><td>'+(r.budget&&!model.partial&&!model.unassignedPaid?asMoney(r.budget-r.cost):"—")+'</td><td class="'+(r.paid-r.cost<0?"cost-due":"cost-paid")+'">'+(model.partial||model.unassignedPaid?"—":asMoney(r.paid-r.cost))+'</td></tr>').join("")+'</tbody></table></div>':'<p class="review-note">No member-wise budget or payments recorded.</p>')+
    (transfers.length?'<div class="project-cost-transfers"><strong>Project balance before settlements</strong>'+transfers.map(t=>'<div><span>'+h(memberName(t.from))+' → '+h(memberName(t.to))+'</span><b>'+asMoney(t.cents)+'</b></div>').join("")+'</div>':"")+
    (model.unassignedBudget?'<p class="cost-rule-notice">Budget not assigned to members: <strong>'+asMoney(model.unassignedBudget)+'</strong></p>':'')+
    (model.unassignedPaid?'<p class="cost-rule-notice">Payments not allocated: <strong>'+asMoney(model.unassignedPaid)+'</strong></p>':'')+
    model.warnings.map(w=>'<p class="cost-rule-notice">'+h(w)+'</p>').join("")+
    '<p class="review-note">* Budget share less recorded cost; this is a planning figure, not a debt. † Paid less cost share (negative = owes, positive = advanced), before any family-wide settlements. Earlier target contributions are excluded. Rules affect future expenses only.</p></section>';
}

function renderMajorPlans() {
  const filter=$("majorPlanStatusFilter").value;
  const allPlans=(state.data.majorPlans||[]);
  const plans=allPlans.filter(function(plan){const status=String(plan.status||"ACTIVE").toUpperCase();return filter?status===filter:status!=="ARCHIVED";});
  const active=allPlans.filter(function(plan){return String(plan.status||"ACTIVE").toUpperCase()==="ACTIVE";});
  const totals=active.reduce(function(result,plan){const calc=majorPlanTotals(plan);result.budget+=calc.budget;result.paid+=calc.paid;result.planned+=calc.planned;return result;},{budget:0,paid:0,planned:0});
  $("majorPlanCount").textContent=plural(plans.length,"plan");
  $("majorPlanSummary").innerHTML=active.length?'<span><small>Active plans</small><strong>'+active.length+'</strong></span><span><small>Proposed</small><strong>'+h(money(totals.budget))+'</strong></span><span><small>Paid actual</small><strong>'+h(money(totals.paid))+'</strong></span><span><small>Preplanned</small><strong>'+h(money(totals.planned))+'</strong></span>':'';
  $("majorPlanGrid").innerHTML=plans.map(function(plan){
    const status=String(plan.status||"ACTIVE").toUpperCase(),calc=majorPlanTotals(plan),bar=Math.max(0,Math.min(100,calc.pct));
    const phases=majorPlanPhases(plan.id,true);
    const phaseRows=phases.map(function(phase){const totals=projectRegisterTotals(plan.id,phase.id),actual=totals.paid,planned=totals.planned,phaseBudget=Number(phase.proposedAmount||0),phasePct=phaseBudget?Math.round(actual/phaseBudget*100):0;return '<div class="major-plan-phase-progress'+(phase.active===false?' archived':'')+'"><div><strong>'+h(phase.name)+'</strong>'+(phase.active===false?'<em>Archived phase</em>':'')+(status==="ACTIVE"&&phase.active!==false?'<button class="phase-add-expense" data-action="add-major-plan-expense" data-id="'+h(plan.id)+'" data-phase="'+h(phase.id)+'">＋ Add here</button>':'')+'</div><small class="phase-cost-caption">'+h((()=>{const r=resolveProjectCostRule(plan,phase,phases,projectRuleMemberIds());return r.error||costRuleLabel(r.rule);})())+'</small><span>'+h(money(actual))+' paid</span><span>'+h(money(planned))+' planned</span><span>'+h(phaseBudget?phasePct+'% of '+money(phaseBudget):'No phase budget')+'</span></div>';}).join("");
    const goal=hasModuleAccess("TARGETS")?(state.data.targets||[]).find(t=>targetPlanFor(t).projectId===plan.id):null;
    let actions='<button class="tiny-button" data-action="print-major-plan" data-id="'+h(plan.id)+'">▧ View / print</button>';
    if(status==="ACTIVE")actions='<button class="primary-button" data-action="add-major-plan-expense" data-id="'+h(plan.id)+'">＋ Paid expense</button><button class="tiny-button" data-action="add-major-plan-preplanned" data-id="'+h(plan.id)+'">◷ Preplanned</button>'+actions+(isAdmin()?'<button class="tiny-button" data-action="edit-major-plan" data-id="'+h(plan.id)+'">Edit plan</button><button class="tiny-button complete-plan" data-action="complete-major-plan" data-id="'+h(plan.id)+'">✓ Complete</button>':'');
    else if(status==="COMPLETED"&&isAdmin())actions+='<button class="tiny-button" data-action="reopen-major-plan" data-id="'+h(plan.id)+'">Reopen</button><button class="danger-button" data-action="archive-major-plan" data-id="'+h(plan.id)+'">Archive</button>';
    else if(status==="ARCHIVED"&&isAdmin())actions+='<button class="tiny-button" data-action="restore-major-plan" data-id="'+h(plan.id)+'">Restore</button>';
    if(goal)actions+='<button class="tiny-button linked-goal-button" data-action="project-review" data-id="'+h(goal.id)+'">▤ Project details</button><button class="tiny-button linked-goal-button" data-action="open-project-goal" data-id="'+h(goal.id)+'">▤ Work plan</button>';
    return '<article class="major-plan-card status-'+h(status.toLowerCase())+'"><header><div><span class="major-plan-status">'+h(status)+'</span><h4>'+h(plan.name)+'</h4><p>'+h(formatDate(plan.startDate))+' → '+h(formatDate(plan.targetDate))+' · '+h(plan.ownerId==="ALL"?"Whole family":memberName(plan.ownerId))+'</p></div><strong>'+h(money(calc.budget))+'</strong></header><div class="major-plan-progress-track"><i style="width:'+bar+'%"></i></div><div class="major-plan-metrics"><span><small>Paid actual</small><strong>'+h(money(calc.paid))+'</strong></span><span><small>Preplanned</small><strong>'+h(money(calc.planned))+'</strong></span><span><small>Remaining</small><strong>'+h(money(calc.remaining))+'</strong></span><span class="'+(calc.committedRemaining<0?'over-budget':'')+'"><small>After commitments</small><strong>'+h(money(calc.committedRemaining))+'</strong></span><span><small>Used</small><strong>'+h(calc.pct)+'%</strong></span></div>'+(readProjectCostNotes(plan.notes).notes?'<p class="major-plan-notes">'+h(readProjectCostNotes(plan.notes).notes)+'</p>':'')+'<details class="major-plan-phase-details" open><summary>Phase progress · '+h(plural(phases.length,"phase"))+'</summary><div>'+phaseRows+'</div></details>'+projectResponsibilityMarkup(plan,false)+'<div class="major-plan-actions">'+actions+'</div><footer>'+h(plural(calc.count,"linked expense","linked expenses"))+' · These records are included once in Family Expenditure.</footer></article>';
  }).join("");
  $("majorPlanEmpty").classList.toggle("hidden",plans.length>0);
}
function openMajorPlanReport(id,autoPrint) {
  const plan=majorPlanById(id); if(!plan)return;
  const calc=majorPlanTotals(plan),phases=majorPlanPhases(plan.id,true),familyName=(state.data.settings&&state.data.settings.familyName)||"Our Family Hub";
  const phaseRows=phases.map(function(phase,index){const totals=projectRegisterTotals(plan.id,phase.id),paid=totals.paid,planned=totals.planned,budget=Number(phase.proposedAmount||0);return '<tr><td>'+(index+1)+'</td><td><strong>'+h(phase.name)+'</strong></td><td class="number">'+h(money(budget))+'</td><td class="number">'+h(money(paid))+'</td><td class="number">'+h(money(planned))+'</td><td class="number">'+h(money(budget-paid))+'</td></tr>';}).join("");
  const expenseRows=calc.entries.slice().sort(function(a,b){return String(a.date).localeCompare(String(b.date));}).map(function(item,index){return '<tr class="'+h(item.status.toLowerCase())+'"><td>'+(index+1)+'</td><td>'+h(formatDate(item.date))+'</td><td>'+h(item.status==="PLANNED"?"Preplanned":"Paid")+'</td><td>'+h(majorPlanPhaseName(item.majorPlanPhaseId)||"Unassigned")+'</td><td>'+h(item.category)+' · '+h(item.subcategory)+'</td><td>'+h(item.sentTo)+'</td><td>'+h(item.fromAccount)+'</td><td>'+h(item.reason)+'</td><td>'+h(expensePayerName(item))+'</td><td>'+h(expenseCostBorneLabel(item))+'</td><td class="number"><strong>'+h(money(item.amount))+'</strong></td></tr>';}).join("");
  const reportWindow=window.open("","majorPlanReport","width=1180,height=850"); if(!reportWindow)return toast("Allow pop-ups to view or print this major-plan report.","error");
  const autoPrintScript=autoPrint?"<script>window.onload=function(){setTimeout(function(){window.print();},200)};<\/script>":"";
  reportWindow.document.open();
  reportWindow.document.write("<!doctype html><html><head><meta charset='utf-8'><title>"+h(plan.name)+" · Major Plan</title><style>@page{size:A4 landscape;margin:9mm}*{box-sizing:border-box}body{margin:0;background:#f3f1f8;color:#24243a;font:11px Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}.report{max-width:1200px;margin:auto;padding:24px;background:#fff;min-height:100vh}.actions{position:sticky;top:0;display:flex;justify-content:flex-end;gap:8px;padding:8px;background:#fff;border-bottom:1px solid #ddd}.actions button{border:0;border-radius:8px;padding:9px 14px;font-weight:700;cursor:pointer}.print{background:#6752c7;color:white}h1{margin:5px 0;font-size:25px}.family{color:#6752c7;font-weight:800;letter-spacing:1px}.meta{color:#69697e}.status{display:inline-block;padding:4px 8px;border-radius:99px;background:#eeeafa;color:#554198;font-weight:800}.summary{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:16px 0}.summary span{padding:10px;border:1px solid #dedbe9;border-radius:10px;background:#f8f7fc}.summary small{display:block;color:#737287}.summary strong{display:block;margin-top:4px;font-size:15px}h2{margin:18px 0 8px;font-size:16px}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #dedde7;padding:6px;vertical-align:top;overflow-wrap:anywhere}th{background:#e9e4fb;text-transform:uppercase;font-size:9px}tbody tr:nth-child(even){background:#edf6ff}tr.planned{background:#fff7d7}.number{text-align:right}.notes{padding:10px;border-left:4px solid #6752c7;background:#f7f5ff}.foot{text-align:right;color:#858597;margin-top:12px}@media print{body{background:#fff}.report{padding:0;max-width:none}.actions{display:none}}</style></head><body><main class='report'><div class='actions'><button onclick='window.close()'>Close view</button><button class='print' onclick='window.print()'>Print project report</button></div><div class='family'>"+h(familyName)+" · MAJOR EXPENDITURE PLAN</div><h1>"+h(plan.name)+"</h1><p class='meta'><span class='status'>"+h(String(plan.status||"ACTIVE").toUpperCase())+"</span> · "+h(formatDate(plan.startDate))+" to "+h(formatDate(plan.targetDate))+" · Owner: "+h(plan.ownerId==="ALL"?"Whole family":memberName(plan.ownerId))+"</p>"+(readProjectCostNotes(plan.notes).notes?"<p class='notes'>"+h(readProjectCostNotes(plan.notes).notes)+"</p>":"")+"<section class='summary'><span><small>Proposed</small><strong>"+h(money(calc.budget))+"</strong></span><span><small>Paid actual</small><strong>"+h(money(calc.paid))+"</strong></span><span><small>Preplanned</small><strong>"+h(money(calc.planned))+"</strong></span><span><small>Remaining</small><strong>"+h(money(calc.remaining))+"</strong></span><span><small>Budget used</small><strong>"+h(calc.pct)+"%</strong></span></section><h2>Phase summary</h2><table><thead><tr><th>Sl.</th><th>Phase</th><th>Budget</th><th>Paid</th><th>Preplanned</th><th>Remaining</th></tr></thead><tbody>"+phaseRows+"</tbody></table>"+projectResponsibilityMarkup(plan,true)+"<h2>Linked expenditure details</h2>"+(calc.count>calc.entries.length?"<p>Totals include the complete project register. This list shows the "+calc.entries.length+" loaded transactions of "+calc.count+".</p>":"")+"<table><thead><tr><th>Sl.</th><th>Date</th><th>Status</th><th>Phase</th><th>Category</th><th>Send to</th><th>From account</th><th>Reason</th><th>Paid by</th><th>Cost borne by</th><th>Amount</th></tr></thead><tbody>"+(expenseRows||"<tr><td colspan='11'>No linked expenditure yet.</td></tr>")+"</tbody></table><p class='foot'>Each linked record is counted once in Family Expenditure · FE v"+h(FRONTEND_VERSION)+" · BE v"+h(state.data.backendVersion||"—")+"</p></main>"+autoPrintScript+"</body></html>");
  reportWindow.document.close();
}
// Sort a copy, never mutate the bootstrap records. Missing timestamps retain source order on date ties.
function sortExpenseRecords(items, mode) {
  const dateKey = function(item){const date=String(item.date||"").slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(date)?date:"";};
  const createdKey = function(item){const timestamp=String(item.createdAt||"").trim();if(!timestamp)return null;const parsed=Date.parse(timestamp);return Number.isFinite(parsed)?parsed:null;};
  return items.map(function(item,index){return {item:item,index:index,date:dateKey(item),created:createdKey(item)};}).sort(function(a,b){
    if(mode==="AMOUNT_DESC"||mode==="AMOUNT_ASC"){
      const difference=Number(b.item.amount||0)-Number(a.item.amount||0);
      if(difference)return mode==="AMOUNT_ASC"?-difference:difference;
    }
    if(mode==="CREATED_DESC"){
      if(a.created!==null&&b.created!==null&&a.created!==b.created)return b.created-a.created;
      if((a.created===null)!==(b.created===null))return a.created===null?1:-1;
    }
    if(a.date!==b.date){if(!a.date||!b.date)return !a.date?1:-1;return mode==="DATE_ASC"?a.date.localeCompare(b.date):b.date.localeCompare(a.date);}
    if(a.created!==null&&b.created!==null&&a.created!==b.created)return b.created-a.created;
    if((a.created===null)!==(b.created===null))return a.created===null?1:-1;
    return a.index-b.index;
  }).map(function(record){return record.item;});
}
function hasExpenseDetailFilters() {return EXPENSE_DETAIL_FILTER_IDS.some(function(id){return Boolean($(id).value);});}
function setExpensePeriod(month) {$("expenseMonth").value=month;renderExpenses();}
function resetExpenseFilters() {EXPENSE_DETAIL_FILTER_IDS.forEach(function(id){$(id).value="";});setExpensePeriod(currentMonth());}
function setExpenseMobileMode(mode) {
  state.expenseMobileMode=mode==="cards"?"cards":"compact";
  if(state.data)renderExpenseMobileRecords(filteredExpenses());
}
function setExpenseWorkspace(mode) {
  if(!["records","overview","projects","regular"].includes(mode))mode="records";
  $("view-expenses").dataset.expenseWorkspace=mode;
  all("[data-expense-workspace-tab]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.expenseWorkspaceTab===mode)));
  if(mode==="projects"||mode==="regular"){
    const panel=document.querySelector(mode==="projects"?".major-plans-panel":".recurring-panel");
    const button=panel&&panel.querySelector(".section-collapse-button");
    if(button&&panel.classList.contains("section-collapsed"))toggleExpenseSection(button);
  }
  const more=document.querySelector(".expense-other-actions");if(more)more.open=false;
}
function scrollToExpenseRecords() { setExpenseWorkspace("records");$("expenseResultBar").scrollIntoView({behavior:"smooth",block:"start"}); }
function setExpenseScope(scope) {
  $("expenseScopeFilter").value=scope;
  if(scope!=="PROJECT"){$("expenseMajorPlanFilter").value="";$("expensePhaseFilter").value="";}
  renderExpenses();
}
function fillExpenseCostFilter(select) {
  const old=select.value;
  select.innerHTML='<option value="">Anyone</option><option value="__REVIEW__">Needs allocation review</option>'+ (state.data.members||[]).map(m=>'<option value="'+h(m.id)+'">'+h(m.name)+'</option>').join("");
  if([...select.options].some(o=>o.value===old))select.value=old;
}
function syncExpensePhaseFilter(planKey,phaseKey) {
  const plan=$(planKey).value,select=$(phaseKey),old=select.value;
  const phases=(state.data.majorPlanPhases||[]).filter(p=>p.majorPlanId===plan);
  select.innerHTML='<option value="">All sub-projects</option>'+(plan?'<option value="__NONE__">Unassigned to sub-project</option>'+phases.map(p=>'<option value="'+h(p.id)+'">'+h(p.name)+(p.active===false?" · Archived":"")+'</option>').join(""):"");
  select.disabled=!plan;
  if(plan&&[...select.options].some(o=>o.value===old))select.value=old;
}
function expenseScopeMatches(item,scope,phase,cost) {
  if(scope==="REGULAR"&&item.majorPlanId||scope==="PROJECT"&&!item.majorPlanId)return false;
  if(phase&&(phase==="__NONE__"?!!item.majorPlanPhaseId:item.majorPlanPhaseId!==phase))return false;
  if(cost){const allocation=expenseRecordedAllocation(item);if(cost==="__REVIEW__"?!!allocation:!allocation||!(allocation[cost]>0))return false;}
  return true;
}
function expenseSearchMatches(item,q){
  if(!q)return true;
  return normalize([item.status,memberName(expenseMemberId(item)),expensePayerName(item),item.category,item.subcategory,majorPlanName(item.majorPlanId),majorPlanPhaseName(item.majorPlanPhaseId),item.sentTo,item.fromAccount,item.reason,item.date,item.amount,money(item.amount)].join(" ")).includes(q);
}
function filteredExpenses() { const month=$("expenseMonth").value,status=$("expenseStatusFilter").value,member=$("expenseMemberFilter").value,payer=$("expensePayerFilter").value,category=$("expenseCategoryFilter").value,subcategory=$("expenseSubcategoryFilter").value,majorPlanId=$("expenseMajorPlanFilter").value,recipient=$("expenseSendToFilter").value,account=$("expenseAccountFilter").value,q=normalize($("expenseSearch").value),scope=$("expenseScopeFilter").value,phase=$("expensePhaseFilter").value,cost=$("expenseCostFilter").value; const matches=state.data.expenses.map(normalizeExpense).filter(function(x){return (!month||String(x.date).slice(0,7)===month)&&(!status||x.status===status)&&(!member||expenseMemberId(x)===member)&&(!payer||x.paidByMemberId===payer)&&(!category||x.category===category)&&(!subcategory||x.subcategory===subcategory)&&(!majorPlanId||x.majorPlanId===majorPlanId)&&(!recipient||x.sentTo===recipient)&&(!account||x.fromAccount===account)&&expenseScopeMatches(x,scope,phase,cost)&&expenseSearchMatches(x,q);}); return sortExpenseRecords(matches,$("expenseSort").value); }
function renderExpenseRegisterFilters(items) {
  const scope=$("expenseScopeFilter").value;
  $("expenseFilterPanel").classList.toggle("project-filter-open",scope==="PROJECT"||!!$("expenseMajorPlanFilter").value);
  all("[data-expense-scope]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.expenseScope===scope)));
  const labels={expenseMonth:"Month",expenseStatusFilter:"Status",expenseMemberFilter:"Historical for",expensePayerFilter:"Paid by",expenseCategoryFilter:"Category",expenseSubcategoryFilter:"Subcategory",expenseMajorPlanFilter:"Project",expensePhaseFilter:"Sub-project",expenseCostFilter:"Cost borne by",expenseSendToFilter:"Recipient",expenseAccountFilter:"Account",expenseSearch:"Search"};
  $("expenseActiveFilters").innerHTML=Object.entries(labels).filter(([key])=>$(key).value&&(key!=="expenseMonth"||$(key).value!==currentMonth())).map(([key,label])=>{const el=$(key),value=el.selectedOptions&&el.selectedOptions[0]?el.selectedOptions[0].textContent:el.value;return '<button type="button" data-clear-expense-filter="'+h(key)+'" aria-label="Clear '+h(label)+' filter">'+h(label)+': '+h(value)+' <span aria-hidden="true">×</span></button>';}).join("");
  const cost=$("expenseCostFilter").value,card=$("expenseCostSnapshot");
  card.classList.toggle("hidden",!cost);
  if(!cost)return;
  if(cost==="__REVIEW__"){card.innerHTML='<strong>Allocation review</strong><small>'+h(plural(items.length,"matching record"))+' · cost allocation could not be verified; review each payment.</small>';return;}
  let paid=0,planned=0;
  items.forEach(item=>{const shares=expenseRecordedAllocation(item);if(shares) {if(item.status==="PAID")paid+=shares[cost]||0;else planned+=shares[cost]||0;}});
  card.innerHTML='<div><small>'+h(memberName(cost))+' · paid cost share</small><strong>'+h(money(paid/100))+'</strong></div><div><small>Planned cost share</small><strong>'+h(money(planned/100))+'</strong></div><small>Register totals show the full expense amounts, not just this member’s share.</small>';
}
function startInlineExpenseEdit(id) {
  const item=state.data.expenses.find(function(entry){return entry.id===id;});
  if(!item||!mayDelete(item))return toast("Only the person who added this expenditure or an administrator can edit it.","error");
  state.inlineExpenseId = id;
  renderExpenses();
  setTimeout(function () { const row = document.querySelector('tr[data-inline-expense-id="'+CSS.escape(id)+'"]'); const input = row && row.querySelector("input"); if (input) { input.focus(); input.select(); } }, 20);
}
function renderInlineExpenseRow(item) {
  return '<tr class="expense-'+h(item.status.toLowerCase())+' inline-expense-row" data-inline-expense-id="'+h(item.id)+'"><td colspan="7">'+
    '<div class="inline-expense-editor"><header>'+memberIdentityMarkup(expenseMemberId(item),false)+'<span class="expense-status '+h(item.status.toLowerCase())+'">'+(item.status==="PLANNED"?'PREPLANNED':'PAID')+'</span><strong>Edit this expenditure directly</strong></header><div class="inline-expense-editor-grid">'+
    '<label>Amount<input class="inline-expense-input number" data-inline-field="amount" type="number" min="0.01" step="0.01" value="'+h(item.amount)+'"></label>'+
    '<label>Date<input class="inline-expense-input" data-inline-field="date" type="date" value="'+h(String(item.date).slice(0,10))+'"></label>'+
    '<input type="hidden" data-inline-field="memberId" value="'+h(expenseMemberId(item))+'"><label>Paid by<strong>'+h(expensePayerName(item))+'</strong><small>Use Full form to change payer or cost split.</small></label>'+
    '<label>Category<select class="inline-expense-input inline-expense-category" data-inline-field="category">'+expenseCategoryOptions(item.category,false)+'</select></label>'+
    '<label>Subcategory<select class="inline-expense-input inline-expense-subcategory" data-inline-field="subcategory">'+expenseSubcategoryOptions(item.category,item.subcategory,false)+'</select></label>'+
    '<label>Paid / sent to<input class="inline-expense-input" data-inline-field="sentTo" maxlength="100" value="'+h(item.sentTo)+'"></label>'+
    '<label>From account<input class="inline-expense-input" data-inline-field="fromAccount" maxlength="100" value="'+h(item.fromAccount)+'"></label>'+
    '<label class="inline-editor-wide">Description / reason<textarea class="inline-expense-input inline-expense-reason" data-inline-field="reason" rows="2" maxlength="500">'+h(item.reason)+'</textarea></label>'+
    '<label>Major plan<select class="inline-expense-input inline-expense-major-plan" data-inline-field="majorPlanId">'+majorPlanOptions(item.majorPlanId||"",true)+'</select></label>'+
    '<label>Plan phase<select class="inline-expense-input inline-expense-major-plan-phase" data-inline-field="majorPlanPhaseId"'+(item.majorPlanId?'':' disabled')+'>'+majorPlanPhaseOptions(item.majorPlanId||"",item.majorPlanPhaseId||"",true)+'</select></label></div><div class="inline-save-actions"><button class="tiny-button" data-action="inline-cancel-expense" data-id="'+h(item.id)+'">Cancel</button><button class="tiny-button save-row-button" data-action="inline-save-expense" data-id="'+h(item.id)+'">✓ Save row</button></div></div></td></tr>';
}
function expensePayerName(item) { const id=item.paidByMemberId;return item.externalPayerName||(!id||id==="ALL"||id==="OTHER"?"Not specified":memberName(id)); }
function renderExpenseDisplayRow(item) {
  const plan=majorPlanName(item.majorPlanId),phase=majorPlanPhaseName(item.majorPlanPhaseId);
  const shared=item.splitMethod&&item.splitMethod!=="PERSONAL"?'<small class="expense-split-line">'+h(item.splitMethod==="EQUAL"?'Equal split':'Custom split')+' · paid by '+h(memberName(item.paidByMemberId))+'</small>':'';
  const quick=item.entrySource==="QUICK_LINK"?'<small class="expense-quick-source">⚡ Quick link · paid by '+h(item.externalPayerName||memberName(item.paidByMemberId))+(item.submittedByName?' · entered by '+h(item.submittedByName):'')+'</small>':'';
  const canEdit=mayDelete(item),actions=canEdit?((item.status==="PLANNED"?'<button class="tiny-button paid-button" data-action="mark-planned-paid" data-id="'+h(item.id)+'">✓ Mark paid</button>':'')+'<button class="row-edit-primary" data-action="inline-edit-expense" data-id="'+h(item.id)+'">✎ Edit row</button><button class="tiny-button" data-action="edit-expense" data-id="'+h(item.id)+'" title="Open every field">Full form</button><button class="danger-button" data-action="delete-expense" data-id="'+h(item.id)+'">Delete</button>'):'<span class="muted">View only</span>';
  return '<tr class="expense-'+h(item.status.toLowerCase())+'"><td><div class="expense-description-cell"><span class="expense-row-icon">₹</span><span><strong>'+h(item.reason||item.sentTo||"Expenditure")+'</strong><small>Paid to '+h(item.sentTo||"—")+' · From '+h(item.fromAccount||"—")+'</small>'+quick+shared+'</span></div></td><td><strong>'+h(formatDate(item.date))+'</strong><span class="expense-status '+h(item.status.toLowerCase())+'">'+(item.status==="PLANNED"?'PREPLANNED':'PAID')+'</span></td><td><span class="expense-category-chip">'+h(item.category)+'</span><small class="expense-subcategory-line">'+h(item.subcategory)+'</small></td><td><div class="expense-party-pair"><small>Paid by</small><strong>'+h(expensePayerName(item))+'</strong><small>Cost borne by</small><strong>'+h(expenseCostBorneLabel(item))+'</strong>'+(expenseMemberId(item)!=="ALL"?'<small>Historical for: '+h(memberName(expenseMemberId(item)))+'</small>':"")+'</div></td><td class="number expense-amount-cell"><strong>'+h(money(item.amount))+'</strong></td><td>'+(plan?'<span class="major-plan-link-chip">'+h(plan)+(phase?'<small>'+h(phase)+'</small>':'')+'</span>':'<span class="muted">—</span>')+'</td><td class="row-edit-cell"><div class="statement-actions">'+actions+'</div></td></tr>';
}
function renderExpenseMobileCard(item) {
  const plan=majorPlanName(item.majorPlanId),phase=majorPlanPhaseName(item.majorPlanPhaseId),canEdit=mayDelete(item);
  const quick=item.entrySource==="QUICK_LINK"?'<span class="expense-mobile-source">⚡ Quick link</span>':'';
  const shared=item.splitMethod&&item.splitMethod!=="PERSONAL"?'<span class="expense-mobile-source">'+h(item.splitMethod==="EQUAL"?'Equal split':'Custom split')+'</span>':'';
  const actions=canEdit?((item.status==="PLANNED"?'<button class="tiny-button paid-button" data-action="mark-planned-paid" data-id="'+h(item.id)+'">✓ Mark paid</button>':'')+'<button class="row-edit-primary" data-action="edit-expense" data-id="'+h(item.id)+'">✎ Edit</button><button class="danger-button" data-action="delete-expense" data-id="'+h(item.id)+'">Delete</button>'):'<span class="muted">View only</span>';
  return '<article class="expense-mobile-card '+h(item.status.toLowerCase())+'"><header><div><span class="expense-category-chip">'+h(item.category)+'</span><span class="expense-status '+h(item.status.toLowerCase())+'">'+(item.status==="PLANNED"?'PREPLANNED':'PAID')+'</span></div><strong>'+h(money(item.amount))+'</strong></header><h3>'+h(item.reason||item.sentTo||"Expenditure")+'</h3><div class="expense-mobile-meta"><span><small>Date</small><b>'+h(formatDate(item.date))+'</b></span><span><small>Paid by</small><b>'+h(expensePayerName(item))+'</b></span><span><small>Cost borne by</small><b>'+h(expenseCostBorneLabel(item))+'</b></span>'+(expenseMemberId(item)!=="ALL"?'<span><small>Historical for</small><b>'+h(memberName(expenseMemberId(item)))+'</b></span>':"")+'<span><small>Paid to</small><b>'+h(item.sentTo||"—")+'</b></span><span><small>From</small><b>'+h(item.fromAccount||"—")+'</b></span></div>'+(item.subcategory?'<p><b>'+h(item.subcategory)+'</b></p>':'')+(plan?'<p class="major-plan-link-chip">'+h(plan)+(phase?'<small>'+h(phase)+'</small>':'')+'</p>':'')+'<div class="expense-mobile-flags">'+quick+shared+'</div><footer>'+actions+'</footer></article>';
}
async function saveInlineExpenseRow(button) {
  const row = button.closest("tr"), id = button.dataset.id;
  const original = state.data.expenses.find(function (item) { return item.id === id; });
  if (!row || !original) return;
  const value = function (field) { const input = row.querySelector('[data-inline-field="'+field+'"]'); return input ? input.value.trim() : ""; };
  const amount = value("amount"), date = value("date"), memberId=value("memberId"), category = value("category"), subcategory = value("subcategory"), sentTo = value("sentTo"), fromAccount = value("fromAccount"), reason = value("reason"), majorPlanId=value("majorPlanId"), majorPlanPhaseId=value("majorPlanPhaseId");
  if (!date || !category || !subcategory || !sentTo || !fromAccount || !reason || !(Number(amount) > 0)) return toast("Complete every row field and enter an amount greater than zero.", "error");
  const normalized = normalizeExpense(original);
  if(normalized.splitMethod!=="PERSONAL"&&(Number(amount)!==Number(normalized.amount)||majorPlanId!==String(normalized.majorPlanId||"")||majorPlanPhaseId!==String(normalized.majorPlanPhaseId||"")))return toast("Use Full form to change the amount or project of a shared expense so you can review the cost allocation.","error");
  if(normalized.splitMethod!=="PERSONAL"&&!expenseSharingEnabled())return toast("Enable expense sharing to edit this shared payment without losing its allocation.","error");
  state.inlineExpenseId = "";
  const result = await mutate("updateExpense", { id: id, date: date, amount: amount, memberId:memberId, category: category, subcategory: subcategory, sentTo: sentTo, fromAccount: fromAccount, reason: reason, entryType: normalized.status === "PLANNED" ? "PREPLANNED" : normalized.entryType, recurringId: normalized.recurringId || "", majorPlanId:majorPlanId, majorPlanPhaseId:majorPlanPhaseId, paidByMemberId:normalized.paidByMemberId, sharedWithIds:normalized.sharedWithIds, splitMethod:normalized.splitMethod, shareAmounts:normalized.shareAmounts }, "Expenditure row updated.", null, "Saving expenditure row…");
  if (!result) { state.inlineExpenseId = id; renderExpenses(); }
}
function renderExpenseCompactRow(item) {
  const reason=item.reason||item.sentTo||"Expenditure";
  const status=item.status==="PLANNED"?"Preplanned":"Paid";
  return '<details class="expense-compact-record '+h(item.status.toLowerCase())+'"><summary><span class="expense-compact-date"><strong>'+h(formatEnglishDate(item.date))+'</strong><small class="compact-status">'+h(status)+'</small></span><strong class="expense-compact-amount">'+h(money(item.amount))+'</strong><span class="expense-compact-reason"><strong>'+h(reason)+'</strong><small>'+h(majorPlanName(item.majorPlanId)||item.category||"Everyday")+' · '+h(expensePayerName(item))+'</small></span><span class="expense-compact-chevron" aria-hidden="true">⌄</span></summary><div class="expense-compact-detail">'+renderExpenseMobileCard(item)+'</div></details>';
}
function renderExpenseMobileRecords(items) {
  const compact=state.expenseMobileMode!=="cards",container=$("expenseMobileCards");
  container.classList.toggle("compact-mode",compact);
  $("expenseCompactMode").setAttribute("aria-pressed",String(compact));
  $("expenseCardMode").setAttribute("aria-pressed",String(!compact));
  container.innerHTML=items.length?items.map(compact?renderExpenseCompactRow:renderExpenseMobileCard).join(""):'<div class="table-empty">No expenditure matches these filters.</div>';
}
function renderExpenses() {
  if(!state.data)return;
  syncExpensePhaseFilter("expenseMajorPlanFilter","expensePhaseFilter");
  const items=filteredExpenses(),paid=items.filter(function(x){return x.status==="PAID";}),planned=items.filter(function(x){return x.status==="PLANNED";}),paidTotal=paid.reduce(function(s,x){return s+Number(x.amount||0);},0),plannedTotal=planned.reduce(function(s,x){return s+Number(x.amount||0);},0);
  if (state.inlineExpenseId && !items.some(function (item) { return item.id === state.inlineExpenseId&&mayDelete(item); })) state.inlineExpenseId = "";
  renderExpenseRegisterFilters(items);
  renderExpenseMemberQuickFilters();
  $("expenseStatementSnapshot").innerHTML='<span><small>Showing</small><strong>'+h(plural(items.length,"entry","entries"))+'</strong></span><span class="snapshot-paid"><small>Paid</small><strong>'+h(money(paidTotal))+'</strong></span><span class="snapshot-planned"><small>Planned</small><strong>'+h(money(plannedTotal))+'</strong></span>';
  $("expenseTotals").innerHTML='<span class="total-pill">'+plural(items.length,"entry","entries")+'</span><span class="total-pill">Paid '+h(money(paidTotal))+'</span>'+(planned.length?'<span class="total-pill planned">Preplanned '+h(money(plannedTotal))+'</span>':'');
  renderExpenseMemberAnalytics(items);
  renderExpenseOverview(items);
  renderExpensePeriodAnalysis();
  renderExpenseSettlements();
  $("expenseRows").innerHTML=items.map(function(item){return item.id===state.inlineExpenseId?renderInlineExpenseRow(item):renderExpenseDisplayRow(item);}).join("");
  renderExpenseMobileRecords(items);
  $("expenseResultCount").textContent=plural(items.length,"record");
  const selectedMonth=$("expenseMonth").value;
  $("expenseThisMonth").setAttribute("aria-pressed",String(selectedMonth===currentMonth()));
  $("expenseAllDates").setAttribute("aria-pressed",String(!selectedMonth));
  $("expenseResetFilters").disabled=!hasExpenseDetailFilters()&&selectedMonth===currentMonth();
  $("expenseEmpty").classList.toggle("hidden",items.length>0);
}
function renderExpenseMemberQuickFilters() {
  const selected=$("expensePayerFilter").value;
  const members=(state.data.members||[]);
  const buttons=[{id:"",name:"All payers"}].concat(members.map(function(member){return {id:member.id,name:member.name};}));
  $("expenseMemberQuickFilters").innerHTML='<span class="member-switcher-label">Paid by</span>'+buttons.map(function(item){return '<button type="button" class="expense-member-switch'+(selected===item.id?' active':'')+'" data-action="quick-filter-expense-payer" data-id="'+h(item.id)+'">'+(item.id?memberAvatarMarkup(item.id,"small"):'<span class="member-avatar small everyone">ALL</span>')+'<span>'+h(item.name)+'</span></button>';}).join("");
}
function memberSelectOptions(selected,allowAll) { return (allowAll?'<option value="ALL" '+(selected==="ALL"?'selected':'')+'>Whole family</option>':'')+(state.data.members||[]).map(function(member){return '<option value="'+h(member.id)+'" '+(selected===member.id?'selected':'')+'>'+h(member.name)+'</option>';}).join(""); }
function expenseAnalyticsRows(items) {
  const ids=[]; items.forEach(function(item){const id=expenseMemberId(item);if(ids.indexOf(id)<0)ids.push(id);});
  return ids.map(function(id){const records=items.filter(function(item){return expenseMemberId(item)===id;}),paid=records.filter(function(item){return item.status==="PAID";}).reduce(function(sum,item){return sum+Number(item.amount||0);},0),planned=records.filter(function(item){return item.status==="PLANNED";}).reduce(function(sum,item){return sum+Number(item.amount||0);},0);return {id:id,name:memberName(id),paid:paid,planned:planned,total:paid+planned,count:records.length};}).sort(function(a,b){return b.total-a.total||a.name.localeCompare(b.name);});
}
function expensePayerAnalyticsRows(items) {
  const rows=new Map();items.forEach(item=>{const id=item.paidByMemberId||"OTHER",name=expensePayerName(item),key=item.externalPayerName?"external:"+name:id;
    if(!rows.has(key))rows.set(key,{id:item.externalPayerName?"OTHER":id,name,paid:0,planned:0,total:0,count:0});
    const row=rows.get(key),amount=Number(item.amount||0);row[item.status==="PAID"?"paid":"planned"]+=amount;row.total+=amount;row.count++;
  });return [...rows.values()].sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name));
}
function renderExpenseMemberAnalytics(items) {
  const rows=expensePayerAnalyticsRows(items),paidTotal=rows.reduce(function(sum,row){return sum+row.paid;},0),max=Math.max(1,...rows.map(function(row){return row.total;}));
  $("expenseMemberSummary").innerHTML=rows.length?rows.map(function(row){const share=paidTotal?Math.round(row.paid/paidTotal*100):0;return '<button type="button" class="member-expense-card" data-action="filter-expense-payer" data-id="'+h(row.id)+'"'+((state.data.members||[]).some(m=>m.id===row.id)?"" : " disabled")+'>'+memberAvatarMarkup(row.id,"summary")+'<span class="member-card-copy"><strong>'+h(row.name)+'</strong><small>'+h(plural(row.count,"entry"))+' · '+share+'% of paid</small><i class="member-spend-track"><b style="width:'+share+'%"></b></i></span><span class="member-money"><b>'+h(money(row.paid))+'</b>'+(row.planned?'<small>'+h(money(row.planned))+' planned</small>':'')+'</span></button>';}).join(""):'<p class="chart-empty">No expenditure matches the selected filters.</p>';
  $("expenseMemberChart").innerHTML=rows.length?rows.map(function(row){const paidWidth=row.paid/max*100,plannedWidth=row.planned/max*100;return '<button type="button" class="expense-bar-row" data-action="filter-expense-payer" data-id="'+h(row.id)+'"'+((state.data.members||[]).some(m=>m.id===row.id)?"" : " disabled")+'><span class="bar-label">'+memberAvatarMarkup(row.id,"tiny")+'<strong>'+h(row.name)+'</strong></span><span class="bar-track"><i class="bar-paid" style="width:'+paidWidth.toFixed(2)+'%"></i><i class="bar-planned" style="width:'+plannedWidth.toFixed(2)+'%"></i></span><span class="bar-value">'+h(money(row.total))+'</span></button>';}).join(""):'<p class="chart-empty">Add expenditure to see the member chart.</p>';
  const categoryMap={};items.filter(function(item){return item.status==="PAID";}).forEach(function(item){categoryMap[item.category]=(categoryMap[item.category]||0)+Number(item.amount||0);});const categories=Object.keys(categoryMap).map(function(name){return {name:name,total:categoryMap[name]};}).sort(function(a,b){return b.total-a.total;}).slice(0,8),categoryMax=Math.max(1,...categories.map(function(item){return item.total;}));
  $("expenseCategoryChart").innerHTML=categories.length?categories.map(function(item){return '<button type="button" class="expense-bar-row" data-action="filter-expense-category" data-category="'+h(item.name)+'"><span class="bar-label"><strong>'+h(item.name)+'</strong></span><span class="bar-track"><i class="bar-category" style="width:'+(item.total/categoryMax*100).toFixed(2)+'%"></i></span><span class="bar-value">'+h(money(item.total))+'</span></button>';}).join(""):'<p class="chart-empty">No paid expenditure in this view.</p>';
}
function expenseBudgetSummary(budget,month,filtered,paidTotal,plannedTotal) {
  if(!(budget>0))return {applicable:false,remaining:null,used:null,note:"Set a monthly budget"};
  if(!month)return {applicable:false,remaining:null,used:null,note:"Select a month to see balance"};
  if(filtered)return {applicable:false,remaining:null,used:null,note:"Reset detail filters for balance"};
  const committed=paidTotal+plannedTotal;
  return {applicable:true,remaining:budget-committed,used:Math.round(committed/budget*100),note:"Against available records"};
}
function renderExpenseOverview(items) {
  const paid=items.filter(function(item){return item.status==="PAID";}),planned=items.filter(function(item){return item.status==="PLANNED";}),paidTotal=paid.reduce(function(sum,item){return sum+Number(item.amount||0);},0),plannedTotal=planned.reduce(function(sum,item){return sum+Number(item.amount||0);},0),budget=Number(state.data.settings.monthlyExpenseBudget||0),month=$("expenseMonth").value,budgetState=expenseBudgetSummary(budget,month,hasExpenseDetailFilters(),paidTotal,plannedTotal);
  $("expenseOverviewPeriod").textContent=month?new Date(month+"-01T00:00:00").toLocaleDateString("en-IN",{month:"long",year:"numeric"}):"All records";
  $("expenseOverviewCards").innerHTML=[
    {icon:"▣",label:"Monthly budget",value:budget>0?money(budget):"Not set",note:budget>0?"Per month · administrator target":"Set in Administration",tone:"budget"},
    {icon:"₹",label:"Paid expenses",value:money(paidTotal),note:plural(paid.length,"payment"),tone:"paid"},
    {icon:"◷",label:"Preplanned",value:money(plannedTotal),note:plural(planned.length,"planned item"),tone:"planned"},
    {icon:budgetState.applicable&&budgetState.remaining<0?"!":"✓",label:"Budget remaining",value:budgetState.applicable?money(budgetState.remaining):"—",note:budgetState.applicable?budgetState.used+"% committed · "+budgetState.note:budgetState.note,tone:budgetState.applicable&&budgetState.remaining<0?"over":"balance"}
  ].map(function(card){return '<article class="expense-overview-card '+card.tone+'"><span class="overview-card-icon">'+h(card.icon)+'</span><div><small>'+h(card.label)+'</small><strong>'+h(card.value)+'</strong><em>'+h(card.note)+'</em></div></article>';}).join("");
  const projectPaid=paid.filter(item=>!!item.majorPlanId).reduce((sum,item)=>sum+Math.round(Number(item.amount||0)*100),0)/100;
  $("expenseDestinationSummary").innerHTML='<div><small>Everyday &amp; regular</small><strong>'+h(money(Math.round((paidTotal-projectPaid)*100)/100))+'</strong></div><div><small>Project payments</small><strong>'+h(money(projectPaid))+'</strong></div><small>Included in paid expenses above.</small>';
  const categoryMap={}; paid.forEach(function(item){categoryMap[item.category]=(categoryMap[item.category]||0)+Number(item.amount||0);});
  const colours=["#ff725e","#15a997","#6d55d9","#efaa22","#3f8ed8","#d05d9b","#7ba73a","#7c8298"], allCategories=Object.keys(categoryMap).map(function(name){return {name:name,total:categoryMap[name]};}).sort(function(a,b){return b.total-a.total;}), categories=allCategories.length>8?allCategories.slice(0,7).concat([{name:"Other categories",total:allCategories.slice(7).reduce(function(sum,item){return sum+item.total;},0)}]):allCategories, categoryTotal=allCategories.reduce(function(sum,item){return sum+item.total;},0);
  let cursor=0; const stops=categories.map(function(item,index){const start=cursor,end=cursor+(categoryTotal?item.total/categoryTotal*100:0);cursor=end;return colours[index]+" "+start.toFixed(2)+"% "+end.toFixed(2)+"%";});
  $("expenseDonutChart").style.background=stops.length?"conic-gradient("+stops.join(",")+")":"conic-gradient(#eceaf4 0 100%)";
  $("expenseDonutChart").innerHTML='<span><small>Total</small><strong>'+h(money(categoryTotal))+'</strong></span>'; $("expenseDonutTotal").textContent=money(categoryTotal);
  $("expenseDonutLegend").innerHTML=categories.length?categories.map(function(item,index){const pct=categoryTotal?Math.round(item.total/categoryTotal*100):0,filter=item.name==="Other categories"?'':' data-action="filter-expense-category" data-category="'+h(item.name)+'"';return '<button type="button"'+filter+'><i style="background:'+colours[index]+'"></i><span><strong>'+h(item.name)+'</strong><small>'+pct+'% · '+h(money(item.total))+'</small></span></button>';}).join(""):'<p class="chart-empty">Add a paid expense to see the category chart.</p>';
  const timeMap={}; paid.forEach(function(item){const key=month?String(item.date).slice(8,10):String(item.date).slice(0,7);timeMap[key]=(timeMap[key]||0)+Number(item.amount||0);});
  const points=Object.keys(timeMap).sort().slice(-14).map(function(key){return {key:key,total:timeMap[key]};}),max=Math.max(1,...points.map(function(point){return point.total;}));
  $("expenseTimelineTitle").textContent=month?"By day":"By month";
  $("expenseTimelineChart").innerHTML=points.length?points.map(function(point){const label=month?Number(point.key):new Date(point.key+"-01T00:00:00").toLocaleDateString("en-IN",{month:"short",year:"2-digit"});return '<div class="timeline-column" title="'+h(label+" · "+money(point.total))+'"><span class="timeline-value">'+h(money(point.total))+'</span><i><b style="height:'+Math.max(5,point.total/max*100).toFixed(2)+'%"></b></i><small>'+h(label)+'</small></div>';}).join(""):'<p class="chart-empty">Paid expenditure will appear here by date.</p>';
}
// Period analysis uses only the paid expense records already returned to this account.
// Dates are compared as validated local calendar strings (no UTC/time-zone shifts).
function expenseAnalysisDate(value) {
  const date=String(value||"").slice(0,10),m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if(!m)return "";
  const y=Number(m[1]),mo=Number(m[2]),d=Number(m[3]);
  return y>=1900&&mo>=1&&mo<=12&&d>=1&&d<=expenseAnalysisMonthDays(y,mo)?date:"";
}
function expenseAnalysisMonthDays(year,month) {return [31,year%4===0&&(year%100!==0||year%400===0)?29:28,31,30,31,30,31,31,30,31,30,31][month-1]||0;}
function expenseAnalysisIso(year,month,day) {return String(year).padStart(4,"0")+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0");}
function expenseAnalysisRanges(mode,selection,today) {
  today=expenseAnalysisDate(today);if(!today)return null;
  const yearly=mode==="year",valid=yearly?/^\d{4}$/:/^\d{4}-(0[1-9]|1[0-2])$/;
  if(!valid.test(selection))return null;
  const y=Number(selection.slice(0,4)),mo=yearly?1:Number(selection.slice(5,7)),todayYear=Number(today.slice(0,4)),todayMonth=Number(today.slice(5,7)),todayDay=Number(today.slice(8,10));
  if(y<1901||y>todayYear||(!yearly&&selection>today.slice(0,7)))return null;
  const partial=yearly?y===todayYear:selection===today.slice(0,7);
  const previousYear=yearly?y-1:mo===1?y-1:y,previousMonth=yearly?1:mo===1?12:mo-1;
  const endMonth=yearly?(partial?todayMonth:12):mo;
  const previousEndMonth=yearly?endMonth:previousMonth;
  const endDay=partial?todayDay:expenseAnalysisMonthDays(y,endMonth);
  const previousEndDay=partial?Math.min(todayDay,expenseAnalysisMonthDays(previousYear,previousEndMonth)):expenseAnalysisMonthDays(previousYear,previousEndMonth);
  return {yearly:yearly,partial:partial,current:{from:expenseAnalysisIso(y,mo,1),to:expenseAnalysisIso(y,endMonth,endDay)},previous:{from:expenseAnalysisIso(previousYear,previousMonth,1),to:expenseAnalysisIso(previousYear,previousEndMonth,previousEndDay)},months:yearly?endMonth:0};
}
function buildExpensePeriodAnalysis(records,ranges) {
  if(!ranges)return null;
  const totals={current:0,previous:0,currentCount:0,previousCount:0},categories=new Map();
  const months=Array.from({length:ranges.months},function(_,i){return {name:String(i+1).padStart(2,"0"),current:0,previous:0};});
  let invalid=0;
  records.forEach(function(item){
    if(item.status!=="PAID")return;
    const date=expenseAnalysisDate(item.date),raw=item.amount,amount=Number(raw);
    if(!date||raw===null||raw===undefined||String(raw).trim()===""||!Number.isFinite(amount)||!Number.isSafeInteger(Math.round(amount*100))){invalid++;return;}
    const side=date>=ranges.current.from&&date<=ranges.current.to?"current":date>=ranges.previous.from&&date<=ranges.previous.to?"previous":"";
    if(!side)return;
    const cents=Math.round(amount*100),category=String(item.category||"").trim()||"Uncategorised";
    totals[side]+=cents;totals[side+"Count"]++;
    if(!categories.has(category))categories.set(category,{name:category,current:0,previous:0});
    categories.get(category)[side]+=cents;
    if(ranges.yearly){const row=months[Number(date.slice(5,7))-1];if(row)row[side]+=cents;}
  });
  const rows=Array.from(categories.values()).sort(function(a,b){return b.current-a.current||b.previous-a.previous||a.name.localeCompare(b.name);});
  return {ranges:ranges,totals:totals,categories:rows,months:months,invalid:invalid};
}
function expenseAnalysisDelta(current,previous) {
  return {amount:current-previous,percent:previous>0?(current-previous)/previous*100:null};
}
function expenseAnalysisMoney(cents) {return money(cents/100);}
function expenseAnalysisChange(current,previous) {
  const change=expenseAnalysisDelta(current,previous),amount=change.amount;
  return (amount>0?"+":"")+expenseAnalysisMoney(amount)+(change.percent===null?"":" ("+(change.percent>0?"+":"")+change.percent.toFixed(1)+"%)");
}
function expenseAnalysisRangeLabel(range) {return formatEnglishDate(range.from)+" – "+formatEnglishDate(range.to);}
function expenseAnalysisMonthLabel(value) {return new Date(2000,Number(value)-1,1).toLocaleDateString("en-IN",{month:"short"});}
function expenseAnalysisTableMarkup(rows,label,monthRows) {
  const body=rows.map(function(row){
    const name=monthRows?expenseAnalysisMonthLabel(row.name):row.name;
    const tone=row.current>row.previous?"increase":row.current<row.previous?"decrease":"";
    return '<tr><th scope="row">'+h(name)+'</th><td>'+h(expenseAnalysisMoney(row.current))+'</td><td>'+h(expenseAnalysisMoney(row.previous))+'</td><td class="'+tone+'">'+h(expenseAnalysisChange(row.current,row.previous))+'</td></tr>';
  }).join("");
  return '<table class="expense-comparison-table"><caption>'+h(label)+'</caption><thead><tr><th scope="col">'+(monthRows?"Month":"Category")+'</th><th scope="col">Selected</th><th scope="col">Previous</th><th scope="col">Change</th></tr></thead><tbody>'+(body||'<tr><td colspan="4">No paid records in either comparison period.</td></tr>')+'</tbody></table>';
}
function getExpensePeriodAnalysis() {
  if(!state.data)return null;
  const yearly=$("expenseAnalysisMode").value==="year",selection=yearly?$("expenseAnalysisYear").value:$("expenseAnalysisMonth").value;
  const ranges=expenseAnalysisRanges(yearly?"year":"month",selection,todayIso());
  return ranges?buildExpensePeriodAnalysis((state.data.expenses||[]).map(normalizeExpense),ranges):null;
}
function expenseAnalysisCardsMarkup(result) {
  const t=result.totals;
  return '<div class="expense-comparison-kpi"><small>Selected period paid</small><strong>'+h(expenseAnalysisMoney(t.current))+'</strong><span>'+h(plural(t.currentCount,"entry","entries"))+'</span></div><div class="expense-comparison-kpi"><small>Previous period paid</small><strong>'+h(expenseAnalysisMoney(t.previous))+'</strong><span>'+h(plural(t.previousCount,"entry","entries"))+'</span></div><div class="expense-comparison-kpi"><small>Change in recorded spending</small><strong class="'+(t.current>t.previous?"increase":t.current<t.previous?"decrease":"")+'">'+h(expenseAnalysisChange(t.current,t.previous))+'</strong><span>'+(t.previous>0?"Compared with previous period":"Percentage unavailable: no positive baseline")+'</span></div>';
}
function expenseAnalysisNotice(result) {
  return "Paid records available to this account only. Preplanned expenses and other register filters are excluded from this comparison."+(result.ranges.partial?" Current period is to date; previous period uses the matching calendar cutoff (or its last day).":" Both periods are complete calendar periods.")+(result.invalid?" "+plural(result.invalid,"paid record")+" with invalid date or amount excluded.":"");
}
function renderExpensePeriodAnalysis() {
  if(!state.data||!$("expensePeriodAnalysis").open)return;
  const yearly=$("expenseAnalysisMode").value==="year";
  $("expenseAnalysisMonthField").classList.toggle("hidden",yearly);
  $("expenseAnalysisYearField").classList.toggle("hidden",!yearly);
  $("expenseAnalysisMonth").max=currentMonth();
  $("expenseAnalysisYear").max=todayIso().slice(0,4);
  const result=getExpensePeriodAnalysis(),content=$("expensePeriodContent");
  $("printExpenseAnalysis").disabled=!result;
  if(!result){content.innerHTML='<p class="chart-empty">Choose a valid current or past month or calendar year.</p>';return;}
  content.innerHTML='<div class="expense-comparison-periods"><span><b>Selected:</b> '+h(expenseAnalysisRangeLabel(result.ranges.current))+'</span><span><b>Previous:</b> '+h(expenseAnalysisRangeLabel(result.ranges.previous))+'</span></div><div class="expense-comparison-kpis">'+expenseAnalysisCardsMarkup(result)+'</div>'+(yearly?'<div class="expense-comparison-scroll" tabindex="0" aria-label="Month comparison">'+expenseAnalysisTableMarkup(result.months,"Month-by-month comparison",true)+'</div>':'')+'<div class="expense-comparison-scroll" tabindex="0" aria-label="Category comparison">'+expenseAnalysisTableMarkup(result.categories,"Category comparison",false)+'</div><p class="expense-comparison-note">'+h(expenseAnalysisNotice(result))+'</p>';
}
function printExpensePeriodAnalysis() {
  if(!state.data)return;
  const result=getExpensePeriodAnalysis();if(!result)return toast("Select a valid month or year first.","error");
  const win=window.open("","familyExpenseAnalysis","width=1000,height=750");
  if(!win)return toast("Allow pop-ups to open the expenditure comparison report.","error");
  const family=(state.data.settings&&state.data.settings.familyName)||"Our Family Hub";
  const report='<main><h1>'+h(family)+' · Expenditure comparison</h1><p class="period"><b>Selected:</b> '+h(expenseAnalysisRangeLabel(result.ranges.current))+'<br><b>Previous:</b> '+h(expenseAnalysisRangeLabel(result.ranges.previous))+'</p><div class="expense-comparison-kpis">'+expenseAnalysisCardsMarkup(result)+'</div>'+(result.ranges.yearly?expenseAnalysisTableMarkup(result.months,"Month-by-month comparison",true):"")+expenseAnalysisTableMarkup(result.categories,"Category comparison",false)+'<p class="note">'+h(expenseAnalysisNotice(result))+'</p></main>';
  win.document.open();
  win.document.write('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Family expenditure comparison</title><style>@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#25243b;background:#f6f6fa;margin:0}main{max-width:900px;margin:auto;padding:20px;background:white}h1{font-size:21px;color:#43349b;margin:0 0 9px}.period{line-height:1.6}.expense-comparison-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:12px 0}.expense-comparison-kpi{padding:8px;border:1px solid #dcd8eb;border-radius:7px;overflow-wrap:anywhere}.expense-comparison-kpi small,.expense-comparison-kpi strong,.expense-comparison-kpi span{display:block}.expense-comparison-kpi strong{font-size:14px;margin:4px 0}.expense-comparison-kpi span,.note{font-size:10px;color:#555}table{width:100%;border-collapse:collapse;margin:12px 0;table-layout:fixed}caption{text-align:left;font-size:14px;font-weight:bold;margin:8px 0}th,td{border:1px solid #dcd8eb;padding:6px;text-align:right;overflow-wrap:anywhere}th:first-child,td:first-child{text-align:left}thead{background:#eae6fa;display:table-header-group}tbody tr:nth-child(even){background:#f4f2fa}tr{break-inside:avoid}.increase{color:#8c2439}.decrease{color:#176541}.actions{display:flex;justify-content:flex-end;padding:10px;gap:8px}.actions button{padding:8px 14px;cursor:pointer}@media print{body{background:white}main{padding:0;max-width:none}.actions{display:none}.expense-comparison-kpis{break-inside:avoid}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><div class="actions"><button type="button" onclick="window.print()">Print / Save PDF</button><button type="button" onclick="window.close()">Close</button></div>'+report+'</body></html>');
  win.document.close();
  try{win.opener=null;}catch(error){}
}

function expenseBalanceTransfers() {
  const balances={}; (state.data.members||[]).forEach(function(member){balances[member.id]=0;});
  (state.data.expenses||[]).map(normalizeExpense).filter(function(item){return item.status==="PAID"&&["EQUAL","CUSTOM"].indexOf(item.splitMethod)>=0;}).forEach(function(item){
    const ids=String(item.sharedWithIds||"").split(",").filter(function(id){return balances[id]!==undefined;}),payer=item.paidByMemberId,amount=Number(item.amount||0); if(!ids.length||balances[payer]===undefined||!(amount>0))return;
    const custom=parseExpenseShares(item.shareAmounts), equal=amount/ids.length; balances[payer]+=amount; ids.forEach(function(id){balances[id]-=item.splitMethod==="CUSTOM"?Number(custom[id]||0):equal;});
  });
  (state.data.settlements||[]).forEach(function(item){const amount=Number(item.amount||0);if(balances[item.fromMemberId]!==undefined)balances[item.fromMemberId]+=amount;if(balances[item.toMemberId]!==undefined)balances[item.toMemberId]-=amount;});
  const debtors=Object.keys(balances).filter(function(id){return balances[id]<-0.005;}).map(function(id){return {id:id,amount:-balances[id]};}),creditors=Object.keys(balances).filter(function(id){return balances[id]>0.005;}).map(function(id){return {id:id,amount:balances[id]};}),transfers=[]; let d=0,c=0;
  while(d<debtors.length&&c<creditors.length){const amount=Math.min(debtors[d].amount,creditors[c].amount);if(amount>0.005)transfers.push({from:debtors[d].id,to:creditors[c].id,amount:Math.round(amount*100)/100});debtors[d].amount-=amount;creditors[c].amount-=amount;if(debtors[d].amount<0.005)d++;if(creditors[c].amount<0.005)c++;}
  return transfers;
}
function renderExpenseSettlements() {
  const enabled=expenseSharingEnabled(),panel=$("expenseSettlementPanel"); panel.classList.toggle("hidden",!enabled); if(!enabled)return;
  $("addExpenseSettlement").classList.toggle("hidden",!isAdmin());
  const transfers=expenseBalanceTransfers();
  $("expenseSettlementSummary").innerHTML=transfers.length?transfers.map(function(item){return '<article class="settlement-card">'+memberAvatarMarkup(item.from,"small")+'<div><strong>'+h(memberName(item.from))+'</strong><small>owes '+h(memberName(item.to))+'</small></div><span class="settlement-arrow">→</span>'+memberAvatarMarkup(item.to,"small")+'<b>'+h(money(item.amount))+'</b>'+(isAdmin()?'<button class="tiny-button" data-action="open-expense-settlement" data-from="'+h(item.from)+'" data-to="'+h(item.to)+'" data-amount="'+h(item.amount)+'">Settle</button>':'')+'</article>';}).join(""):'<div class="settled-up"><span>✓</span><div><strong>All settled up</strong><small>No outstanding shared-expense balance.</small></div></div>';
  const history=(state.data.settlements||[]).slice().sort(function(a,b){return String(b.date).localeCompare(String(a.date));});
  $("expenseSettlementHistory").innerHTML=history.length?'<details><summary>Settlement history · '+history.length+'</summary>'+history.map(function(item){return '<div class="settlement-history-row"><span>'+memberIdentityMarkup(item.fromMemberId,true)+' → '+memberIdentityMarkup(item.toMemberId,true)+'</span><span><strong>'+h(money(item.amount))+'</strong><small>'+h(formatDate(item.date))+(item.paymentMode?' · '+h(item.paymentMode):'')+'</small></span>'+(isAdmin()?'<button class="danger-button" data-action="delete-expense-settlement" data-id="'+h(item.id)+'">Remove</button>':'')+'</div>';}).join("")+'</details>':'';
}
function openExpenseSettlementDialog(fromId,toId,amount) {
  if(!isAdmin()||!expenseSharingEnabled())return;
  $("expenseSettlementForm").reset(); fillMemberSelect($("settlementFromMember"),fromId||state.data.user.id,false); fillMemberSelect($("settlementToMember"),toId||((state.data.members||[]).find(function(member){return member.id!==$("settlementFromMember").value;})||{}).id,false); $("settlementAmount").value=amount||""; $("settlementDate").value=todayIso(); openDialog("expenseSettlementDialog");
}
function toggleExpenseSection(button) { const panel=button.closest(".panel"); if(!panel)return; const collapsed=panel.classList.toggle("section-collapsed"); button.textContent=collapsed?"Show section":"Hide section"; button.setAttribute("aria-expanded",collapsed?"false":"true"); }
function recurringIsActive(item) { return !(item.active === false || String(item.active).toLowerCase() === "false"); }
function recurringIntervalMonthsClient(item) {
  const frequency=String(item.frequency||"MONTHLY").toUpperCase();
  return frequency==="QUARTERLY"?3:frequency==="HALF_YEARLY"?6:frequency==="YEARLY"?12:frequency==="CUSTOM"?Math.max(1,Math.min(60,Number(item.intervalMonths)||1)):1;
}
function recurringFrequencyLabel(item) {
  const frequency=String(item.frequency||"MONTHLY").toUpperCase();
  if(frequency==="QUARTERLY")return "Quarterly";
  if(frequency==="HALF_YEARLY")return "Half-yearly";
  if(frequency==="YEARLY")return "Yearly";
  if(frequency==="CUSTOM")return "Every "+recurringIntervalMonthsClient(item)+" months";
  return "Monthly";
}
function recurringFrequencyOptions(selected) {
  return [["MONTHLY","Monthly"],["QUARTERLY","Quarterly"],["HALF_YEARLY","Half-yearly"],["YEARLY","Yearly"],["CUSTOM","Custom months"]].map(function(option){return '<option value="'+option[0]+'" '+(selected===option[0]?'selected':'')+'>'+option[1]+'</option>';}).join("");
}
function addRecurringMonthsClient(iso,months) {
  const parts=String(iso||"").slice(0,10).split("-").map(Number); if(parts.length!==3||!parts[0])return "";
  const targetMonth=parts[1]-1+Number(months||1),year=parts[0]+Math.floor(targetMonth/12),month=((targetMonth%12)+12)%12;
  const day=Math.min(parts[2],new Date(Date.UTC(year,month+1,0)).getUTCDate());
  return [year,String(month+1).padStart(2,"0"),String(day).padStart(2,"0")].join("-");
}
function recurringForecastBetween(items,startIso,endIso) {
  return items.filter(recurringIsActive).reduce(function(total,item){
    const amount=Number(item.estimatedAmount||0); if(!(amount>0))return total;
    let due=String(item.nextDueDate||"").slice(0,10),guard=0,interval=recurringIntervalMonthsClient(item);
    while(due&&due<startIso&&guard++<240)due=addRecurringMonthsClient(due,interval);
    while(due&&due<=endIso&&guard++<480){total+=amount;due=addRecurringMonthsClient(due,interval);}
    return total;
  },0);
}
function filteredRecurringExpenses() {
  const status=$("recurringStatusFilter").value,q=normalize($("recurringSearch").value);
  return (state.data.recurringExpenses||[]).filter(function(item){
    const active=recurringIsActive(item),days=recurringDaysUntil(item),frequency=String(item.frequency||"MONTHLY").toUpperCase();
    const matchesStatus=!status||(status==="INACTIVE"&&!active)||(status==="OVERDUE"&&active&&days<0)||(status==="DUE"&&active&&days===0)||(status==="UPCOMING"&&active&&days>=0&&days<=30)||(status==="MONTHLY"&&frequency==="MONTHLY")||(status==="YEARLY"&&frequency==="YEARLY");
    return matchesStatus&&(!q||normalize([item.title,memberName(expenseMemberId(item)),item.category,item.subcategory,item.sentTo,item.fromAccount,item.reason,majorPlanName(item.majorPlanId)].join(" ")).includes(q));
  });
}
function recurringDaysUntil(item) { const date=expenseAnalysisDate(item.nextDueDate); return date?Math.round((Date.parse(date+"T00:00:00Z")-Date.parse(todayIso()+"T00:00:00Z"))/86400000):NaN; }
function recurringDuePresentation(item) {
  if(!recurringIsActive(item))return {className:"inactive",text:"Inactive"};
  const days=recurringDaysUntil(item); if(!Number.isFinite(days))return {className:"inactive",text:"Invalid due date"}; if(days<0)return {className:"overdue",text:plural(Math.abs(days),"day")+" overdue"};
  if(days===0)return {className:"due",text:"Due today"};
  if(days===1)return {className:"soon",text:"Due tomorrow"};
  if(days<=7)return {className:"soon",text:"Due in "+days+" days"};
  return {className:"scheduled",text:formatDate(item.nextDueDate)};
}
function renderRecurringInlineRow(item) {
  const active=recurringIsActive(item),custom=String(item.frequency).toUpperCase()==="CUSTOM";
  return '<tr class="recurring-edit-row" data-recurring-id="'+h(item.id)+'">'+
    '<td><label class="compact-check"><input data-recurring-field="active" type="checkbox" '+(active?'checked':'')+'><span>'+(active?'On':'Off')+'</span></label></td>'+
    '<td><input class="recurring-inline-input" data-recurring-field="title" maxlength="100" value="'+h(item.title)+'"><textarea class="recurring-inline-input recurring-inline-reason" data-recurring-field="reason" rows="2" maxlength="500">'+h(item.reason||"")+'</textarea></td>'+
    '<td><select class="recurring-inline-input" data-recurring-field="memberId">'+memberSelectOptions(expenseMemberId(item),true)+'</select></td>'+
    '<td><select class="recurring-inline-input inline-recurring-category" data-recurring-field="category">'+expenseCategoryOptions(item.category,true)+'</select><select class="recurring-inline-input inline-recurring-subcategory" data-recurring-field="subcategory">'+expenseSubcategoryOptions(item.category,item.subcategory,true)+'</select></td>'+
    '<td><select class="recurring-inline-input inline-recurring-frequency" data-recurring-field="frequency">'+recurringFrequencyOptions(String(item.frequency||"MONTHLY").toUpperCase())+'</select><label class="recurring-custom-row '+(custom?'':'hidden')+'">Months<input class="recurring-inline-input" data-recurring-field="intervalMonths" type="number" min="1" max="60" value="'+h(item.intervalMonths||1)+'"></label></td>'+
    '<td><input class="recurring-inline-input number" data-recurring-field="estimatedAmount" type="number" min="0" step="0.01" value="'+h(item.estimatedAmount||"")+'"></td>'+
    '<td><input class="recurring-inline-input" data-recurring-field="nextDueDate" type="date" value="'+h(String(item.nextDueDate||"").slice(0,10))+'"></td>'+
    '<td><input class="recurring-inline-input" data-recurring-field="sentTo" maxlength="100" value="'+h(item.sentTo||"")+'"></td>'+
    '<td><input class="recurring-inline-input" data-recurring-field="fromAccount" maxlength="100" value="'+h(item.fromAccount||"")+'"><input class="recurring-inline-input recurring-remind-input" data-recurring-field="remindDays" maxlength="40" value="'+h(item.remindDays||"7,1,0")+'" title="Reminder days"></td>'+
    '<td><select class="recurring-inline-input inline-recurring-major-plan" data-recurring-field="majorPlanId">'+majorPlanOptions(item.majorPlanId||"",true)+'</select><select class="recurring-inline-input inline-recurring-major-plan-phase" data-recurring-field="majorPlanPhaseId" '+(item.majorPlanId?'':'disabled')+'>'+majorPlanPhaseOptions(item.majorPlanId||"",item.majorPlanPhaseId||"",true)+'</select></td>'+
    '<td class="recurring-action-cell">'+(state.recurringEditAll?'<span class="editing-row-label">Bulk edit</span>':'<div class="inline-save-actions"><button class="tiny-button save-row-button" data-action="inline-save-recurring" data-id="'+h(item.id)+'">✓ Save</button><button class="tiny-button" data-action="inline-cancel-recurring">Cancel</button></div>')+'</td></tr>';
}
function renderRecurringViewRow(item) {
  const due=recurringDuePresentation(item),active=recurringIsActive(item),project=majorPlanName(item.majorPlanId),phase=majorPlanPhaseName(item.majorPlanPhaseId);
  const canEdit=mayDelete(item),actions=(canEdit?((active?'<button class="primary-button" data-action="pay-recurring-expense" data-id="'+h(item.id)+'">✓ Paid</button>':'')+'<button class="row-edit-primary" data-action="inline-edit-recurring" data-id="'+h(item.id)+'">✎ Edit row</button><button class="tiny-button" data-action="edit-recurring-expense" data-id="'+h(item.id)+'">↗ Form</button><button class="danger-button" data-action="delete-recurring-expense" data-id="'+h(item.id)+'">Delete</button>'):'<span class="muted">View only</span>')+'<button class="tiny-button" data-action="duplicate-recurring-expense" data-id="'+h(item.id)+'">Duplicate</button>';
  return '<tr class="recurring-view-row '+h(due.className)+'"><td><span class="schedule-status '+(active?'active':'inactive')+'">'+(active?'Active':'Inactive')+'</span></td><td><strong>'+h(item.title)+'</strong><small>'+h(item.reason||"")+'</small></td><td>'+memberIdentityMarkup(expenseMemberId(item),true)+'</td><td><span class="expense-category-chip">'+h(item.category||"Other")+'</span><small>'+h(item.subcategory||"General")+'</small></td><td><span class="frequency-chip">↻ '+h(recurringFrequencyLabel(item))+'</span></td><td class="number"><strong>'+(Number(item.estimatedAmount||0)>0?h(money(item.estimatedAmount)):'<span class="muted">At payment</span>')+'</strong></td><td><span class="due-chip '+h(due.className)+'">'+h(due.text)+'</span><small>'+h(formatDate(item.nextDueDate))+(item.lastPaidDate?' · Last '+h(formatDate(item.lastPaidDate)):'')+'</small></td><td>'+h(item.sentTo||"—")+'</td><td>'+h(item.fromAccount||"—")+'</td><td>'+(project?'<span class="major-plan-link-chip compact">'+h(project)+(phase?'<small>'+h(phase)+'</small>':'')+'</span>':'<span class="muted">—</span>')+'</td><td class="recurring-action-cell"><div class="recurring-row-actions">'+actions+'</div></td></tr>';
}
function renderRecurringExpenses() {
  const allItems=state.data.recurringExpenses||[],items=filteredRecurringExpenses(),today=todayIso(),year=Number(today.slice(0,4)),month=Number(today.slice(5,7));
  const canBulkEdit=isAdmin();
  if(!canBulkEdit)state.recurringEditAll=false;
  const monthEnd=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10),yearEnd=year+"-12-31",monthStart=today.slice(0,7)+"-01",yearStart=year+"-01-01";
  const active=allItems.filter(recurringIsActive),overdue=active.filter(function(item){return Number(item.daysUntil)<0;}),next30=active.filter(function(item){return Number(item.daysUntil)>=0&&Number(item.daysUntil)<=30;});
  $("recurringExpenseCount").textContent=plural(allItems.length,"payment")+(overdue.length?" · "+overdue.length+" overdue":"");
  $("recurringSummary").innerHTML='<article><small>Active schedules</small><strong>'+active.length+'</strong></article><article class="danger"><small>Overdue</small><strong>'+overdue.length+'</strong></article><article><small>Due in 30 days</small><strong>'+next30.length+'</strong></article><article><small>Expected this month</small><strong>'+h(money(recurringForecastBetween(allItems,monthStart,monthEnd)))+'</strong></article><article><small>Expected this year</small><strong>'+h(money(recurringForecastBetween(allItems,yearStart,yearEnd)))+'</strong></article>';
  if(state.inlineRecurringId&&!items.some(function(item){return item.id===state.inlineRecurringId;}))state.inlineRecurringId="";
  $("recurringExpenseList").innerHTML=items.map(function(item){return (state.recurringEditAll||(item.id===state.inlineRecurringId&&mayDelete(item)))?renderRecurringInlineRow(item):renderRecurringViewRow(item);}).join("");
  $("recurringEditAll").classList.toggle("hidden",state.recurringEditAll||!canBulkEdit);
  $("recurringCancelAll").classList.toggle("hidden",!state.recurringEditAll);
  $("recurringSaveAll").classList.toggle("hidden",!state.recurringEditAll);
  $("recurringExpenseEmpty").innerHTML=allItems.length?"No regular payment matches the selected filter.":"No regular payment added. Choose <strong>Add regular payment</strong> to add one now or later.";
  $("recurringExpenseEmpty").classList.toggle("hidden",items.length>0);
}
function startInlineRecurringEdit(id) { const item=(state.data.recurringExpenses||[]).find(function(entry){return entry.id===id;});if(!item||!mayDelete(item))return toast("Only the person who added this regular payment or an administrator can edit it.","error");state.recurringEditAll=false;state.inlineRecurringId=id;renderRecurringExpenses();setTimeout(function(){const row=document.querySelector('tr[data-recurring-id="'+CSS.escape(id)+'"]'),input=row&&row.querySelector('[data-recurring-field="title"]');if(input){input.focus();input.select();}},20); }
function collectRecurringRow(row,item) {
  const element=function(field){return row.querySelector('[data-recurring-field="'+field+'"]');},value=function(field){const input=element(field);return input?String(input.value||"").trim():"";};
  const frequency=value("frequency"),intervalMonths=frequency==="CUSTOM"?Number(value("intervalMonths")):recurringIntervalMonthsClient({frequency:frequency});
  const payload={id:item.id,active:element("active").checked,title:value("title"),memberId:value("memberId"),estimatedAmount:value("estimatedAmount")||0,frequency:frequency,intervalMonths:intervalMonths,nextDueDate:value("nextDueDate"),category:value("category"),subcategory:value("subcategory"),sentTo:value("sentTo"),fromAccount:value("fromAccount"),reason:value("reason"),remindDays:value("remindDays")||"7,1,0",recipientIds:item.recipientIds||"ALL",majorPlanId:value("majorPlanId"),majorPlanPhaseId:value("majorPlanPhaseId")};
  if(!payload.title||!payload.nextDueDate||!payload.category||!payload.subcategory||!payload.sentTo||!payload.fromAccount||!payload.reason)throw new Error("Complete all required fields in “"+(payload.title||"untitled payment")+"”.");
  if(frequency==="CUSTOM"&&(!(intervalMonths>=1)||intervalMonths>60))throw new Error("Custom frequency must be between 1 and 60 months.");
  return payload;
}
async function saveInlineRecurringRow(button) {
  const row=button.closest("tr"),item=(state.data.recurringExpenses||[]).find(function(entry){return entry.id===button.dataset.id;});if(!row||!item)return;
  let payload;try{payload=collectRecurringRow(row,item);}catch(error){return toast(error.message,"error");}
  state.inlineRecurringId="";const result=await mutate("updateRecurringExpense",payload,"Regular payment row updated.",null,"Saving regular payment…");if(!result){state.inlineRecurringId=item.id;renderRecurringExpenses();}
}
function toggleRecurringEditAll(active) { if(active&&!isAdmin())return toast("Only an administrator can edit all regular payments together.","error");state.recurringEditAll=!!active;state.inlineRecurringId="";renderRecurringExpenses(); }
async function saveAllRecurringRows() {
  if(!isAdmin())return toast("Only an administrator can save all regular payments together.","error");
  const rows=all("tr[data-recurring-id]",$("recurringExpenseList"));if(!rows.length)return toast("No regular-payment rows are visible to save.","error");
  let items;try{items=rows.map(function(row){const item=(state.data.recurringExpenses||[]).find(function(entry){return entry.id===row.dataset.recurringId;});return collectRecurringRow(row,item);});}catch(error){return toast(error.message,"error");}
  state.recurringEditAll=false;const result=await mutate("bulkUpdateRecurringExpenses",{items:items},plural(items.length,"regular payment")+" updated.",null,"Saving all regular payments…");if(!result){state.recurringEditAll=true;renderRecurringExpenses();}
}
function duplicateRecurringExpense(id) {
  const item=(state.data.recurringExpenses||[]).find(function(entry){return entry.id===id;});if(!item)return;
  editRecurringExpense(id);$("recurringExpenseId").value="";$("recurringExpenseTitle").value=item.title+" copy";$("recurringExpenseDialogTitle").textContent="Duplicate regular payment";
}
function recurringExportRows() { return filteredRecurringExpenses().map(function(item){return Object.assign({},item,{memberName:memberName(expenseMemberId(item)),active:recurringIsActive(item)?"Yes":"No",frequencyLabel:recurringFrequencyLabel(item),majorPlanName:majorPlanName(item.majorPlanId),majorPlanPhaseName:majorPlanPhaseName(item.majorPlanPhaseId)});}); }
function printRecurringExpenses() {
  const items=recurringExportRows();if(!items.length)return toast("No regular payments match the selected filter.","error");
  const rows=items.map(function(item,index){const due=recurringDuePresentation(item);return '<tr><td>'+(index+1)+'</td><td>'+h(item.active)+'</td><td><strong>'+h(item.title)+'</strong><br><small>'+h(item.reason)+'</small></td><td>'+h(item.memberName)+'</td><td>'+h(item.category)+' · '+h(item.subcategory)+'</td><td>'+h(item.frequencyLabel)+'</td><td class="number">'+h(Number(item.estimatedAmount||0)>0?money(item.estimatedAmount):"At payment")+'</td><td>'+h(formatDate(item.nextDueDate))+'<br><small>'+h(due.text)+'</small></td><td>'+h(item.sentTo)+'</td><td>'+h(item.fromAccount)+'</td><td>'+h(item.majorPlanName||"—")+'</td></tr>';}).join("");
  const report=window.open("","regularPaymentReport","width=1180,height=850");if(!report)return toast("Allow pop-ups to open the regular-payment report.","error");
  report.document.write("<!doctype html><html><head><meta charset='utf-8'><title>Regular Payments</title><style>body{font:12px Arial;color:#24233d;margin:0;background:#f5f4fa}.report{max-width:1200px;margin:auto;padding:24px}.actions{text-align:right;margin-bottom:14px}button{padding:8px 12px;border:1px solid #6651c7;border-radius:8px;background:white;color:#513da8;font-weight:bold;margin-left:6px}h1{margin:0 0 5px}.meta{color:#68677b}.summary{display:flex;gap:8px;flex-wrap:wrap;margin:15px 0}.summary span{padding:8px 11px;border-radius:9px;background:#ede9ff;font-weight:bold}table{width:100%;border-collapse:collapse}th,td{padding:7px;border:1px solid #dddbe8;vertical-align:top}th{background:#e9e4fb;text-align:left;font-size:10px;text-transform:uppercase}tbody tr:nth-child(even){background:#eef6ff}.number{text-align:right}@media print{body{background:#fff}.report{max-width:none;padding:0}.actions{display:none}}</style></head><body><main class='report'><div class='actions'><button onclick='window.close()'>Close</button><button onclick='window.print()'>Print</button></div><h1>Regular Payments</h1><p class='meta'>"+h((state.data.settings&&state.data.settings.familyName)||"Our Family Hub")+" · Printed "+h(formatDate(todayIso()))+"</p><section class='summary'><span>"+h(plural(items.length,"schedule"))+"</span><span>FE v"+h(FRONTEND_VERSION)+"</span><span>BE v"+h(state.data.backendVersion||"—")+"</span></section><table><thead><tr><th>#</th><th>Active</th><th>Payment</th><th>Member</th><th>Category</th><th>Frequency</th><th>Expected</th><th>Next due</th><th>Send to</th><th>Account</th><th>Major plan</th></tr></thead><tbody>"+rows+"</tbody></table></main></body></html>");report.document.close();
}
function filteredIncome() { const month=$("incomeMonth").value,cat=$("incomeCategoryFilter").value,member=$("incomeMemberFilter").value,q=normalize($("incomeSearch").value); return state.data.income.filter(function(x){return (!month||String(x.date).slice(0,7)===month)&&(!cat||x.category===cat)&&(!member||x.receivedBy===member)&&(!q||normalize([x.source,x.category,x.receivingMode,memberName(x.receivedBy)].join(" ")).includes(q));}).map(function(x){return Object.assign({},x,{receivedByName:memberName(x.receivedBy)});}); }
function renderIncome() { const items=filteredIncome(),total=items.reduce(function(s,x){return s+Number(x.amount||0);},0); $("incomeTotals").innerHTML='<span class="total-pill green">'+plural(items.length,"entry","entries")+'</span><span class="total-pill green">Total '+h(money(total))+'</span>'; $("incomeRows").innerHTML=items.map(function(x){return '<tr><td>'+h(formatDate(x.date))+'</td><td><strong>'+h(x.source)+'</strong></td><td>'+h(x.category)+'</td><td>'+memberIdentityMarkup(x.receivedBy,true)+'</td><td>'+h(x.receivingMode)+'</td><td class="number"><strong>'+h(money(x.amount))+'</strong></td><td><div class="row-actions">'+(mayDelete(x)?'<button class="tiny-button" data-action="edit-income" data-id="'+h(x.id)+'">Edit</button><button class="danger-button" data-action="delete-income" data-id="'+h(x.id)+'">×</button>':'<span class="muted">View only</span>')+'</div></td></tr>';}).join(""); $("incomeEmpty").classList.toggle("hidden",items.length>0); }

// Funding and project completion are independent, including for overfunded goals.
function targetFunding(item) {
  const target=Math.max(0,Math.round((Number(item.targetAmount)||0)*100)),saved=Math.max(0,Math.round((Number(item.currentAmount)||0)*100));
  const rawPercent=target?Math.round(saved/target*10000)/100:0;
  const percent=target&&saved<target?Math.min(99.99,rawPercent):rawPercent;
  return {target:target/100,saved:saved/100,remaining:Math.max(0,target-saved)/100,surplus:Math.max(0,saved-target)/100,percent,bar:Math.min(100,percent),funded:target>0&&saved>=target};
}
function normalizeTargetPlan(raw) {
  if(typeof raw==="string"){try{raw=JSON.parse(raw);}catch(error){raw={};}}
  raw=raw&&typeof raw==="object"?raw:{};
  const statuses=["PLANNED","IN_PROGRESS","COMPLETED"],linked=Number(raw.version)>=3||!!raw.projectId,subprojects=Number(raw.version)>=4,monitoring=Number(raw.version)>=5,allocation=Number(raw.version)>=6;
  const date=function(value){return /^\d{4}-\d{2}-\d{2}$/.test(String(value||""))?String(value):"";};
  const phases=(Array.isArray(raw.phases)?raw.phases:[]).slice(0,24).map(function(p){
    p=p&&typeof p==="object"?p:{};
    const status=statuses.includes(p.status)?p.status:"PLANNED";
    const progress=status==="COMPLETED"?100:status==="PLANNED"?0:Math.max(0,Math.min(99,Math.round(Number(p.progress)||0)));
    const budget=Math.max(0,Math.min(100000000000,Math.round((Number(p.budget)||0)*100)/100));
    return {title:String(p.title||"").trim().slice(0,80),startDate:date(p.startDate),dueDate:date(p.dueDate),budget,progress,status,details:String(p.details||"").trim().slice(0,300),...(linked?{projectPhaseId:String(p.projectPhaseId||"").slice(0,60)}:{}),...(subprojects?{tasks:(Array.isArray(p.tasks)?p.tasks:[]).slice(0,12).map(t=>({title:String(t&&t.title||"").trim().slice(0,100),status:statuses.includes(t&&t.status)?t.status:"PLANNED",dueDate:date(t&&t.dueDate)})).filter(t=>t.title)}:{}),...(monitoring?{phaseKey:String(p.phaseKey||"").slice(0,60),completedAt:date(p.completedAt)}:{})};
  }).filter(function(p){return p.title;});
  let status=statuses.includes(raw.status)?raw.status:"PLANNED";
  if(status==="COMPLETED"&&phases.some(function(p){return p.status!=="COMPLETED";}))status="IN_PROGRESS";
  if(status==="PLANNED"&&phases.some(function(p){return p.status!=="PLANNED";}))status="IN_PROGRESS";
  if(monitoring)status=overallPhaseStatus(phases,status);
  const history=monitoring&&Array.isArray(raw.history)?raw.history.slice(-24).filter(e=>e&&statuses.includes(e.status)).map(e=>({at:String(e.at||"").slice(0,30),title:String(e.title||"").slice(0,80),status:e.status,progress:Math.max(0,Math.min(100,Math.round(Number(e.progress)||0))),phaseKey:String(e.phaseKey||"").slice(0,60)})):[];
  return {version:allocation?6:monitoring?5:subprojects?4:linked?3:2,status,phases,...(allocation?{historicalSpent:Math.max(0,Math.round((Number(raw.historicalSpent)||0)*100)/100),allocationHistory:(Array.isArray(raw.allocationHistory)?raw.allocationHistory:[]).slice(-12).filter(e=>e&&Number.isFinite(Number(e.amount))&&Number.isFinite(Number(e.allocated))).map(e=>({at:String(e.at||"").slice(0,30),amount:Number(e.amount),allocated:Number(e.allocated)}))}:{}),...(linked?{projectId:String(raw.projectId||"").slice(0,60)}:{}),...(monitoring?{history}:{})};
}
// Keep the amount with its phase in the shared details field, including on older clients.
function phaseSpend(details){
  const m=/^Spent from contributions: (\d+\.\d{2})(?:\n|$)/.exec(details||"");
  return {amount:m?Number(m[1]):0,notes:m?details.slice(m[0].length):details||""};
}
function phaseSpendText(amount,notes){
  return (Number(amount)>0?"Spent from contributions: "+Number(amount).toFixed(2)+"\n":"")+notes.trim();
}
function allocatedSpend(phases){
  return phases.reduce((sum,p)=>sum+Math.round(phaseSpend(p.details).amount*100),0)/100;
}
function targetPhaseMetrics(plan,targetAmount){
  const phases=plan.phases||[],count=phases.length;
  const budgetCents=phases.reduce(function(sum,p){return sum+Math.round((Number(p.budget)||0)*100);},0);
  const targetCents=Math.round((Number(targetAmount)||0)*100);
  const progress=count?Math.round(phases.reduce(function(sum,p){return sum+Number(p.progress||0);},0)/count):plan.status==="COMPLETED"?100:0;
  const done=phases.filter(function(p){return p.status==="COMPLETED";}).length;
  return {count,done,progress,budget:budgetCents/100,unallocated:Math.max(0,targetCents-budgetCents)/100,overallocated:Math.max(0,budgetCents-targetCents)/100};
}
function targetPlansSynced(){return !!(state.data&&Number(state.data.targetPlanningVersion)>=1);}
function localTargetPlanKey(id){return "myfamily-target-plan-v1:"+encodeURIComponent(state.data.user.id)+":"+encodeURIComponent(id);}
function localTargetPlan(item){if(!mayDelete(item))return null;try{const raw=localStorage.getItem(localTargetPlanKey(item.id));return raw?normalizeTargetPlan(raw):null;}catch(error){return null;}}
function targetPlanFor(item){return normalizeTargetPlan(targetPlansSynced()&&item.planJson?item.planJson:localTargetPlan(item));}
function targetPlanLabel(status){return {PLANNED:"Planning",IN_PROGRESS:"In progress",COMPLETED:"Completed"}[status]||"Planning";}
function targetDueInfo(date, today, completed){
  const end=Date.parse(String(date||"").slice(0,10)+"T00:00:00Z"),start=Date.parse(String(today)+"T00:00:00Z");
  if(!Number.isFinite(end)||!Number.isFinite(start))return {label:"No deadline",tone:"neutral",days:null};
  const days=Math.round((end-start)/86400000);
  if(completed)return {label:"Completed",tone:"green",days};
  return days<0?{label:Math.abs(days)+"d overdue",tone:"red",days}:days===0?{label:"Due today",tone:"amber",days}:days<=30?{label:days+"d left",tone:"amber",days}:{label:days+"d left",tone:"neutral",days};
}
function targetSummaryTotals(items) {
  return items.reduce(function(total,item){const f=targetFunding(item);total.target+=f.target;total.saved+=f.saved;total.remaining+=f.remaining;total.surplus+=f.surplus;return total;},{target:0,saved:0,remaining:0,surplus:0});
}
function targetAllocationSupported(){return !!(state.data&&Number(state.data.targetPlanningVersion)>=7);}
function targetMonitoringSupported(){return !!(state.data&&Number(state.data.targetPlanningVersion)>=6);}
function targetSubprojectsSupported(){return !!(state.data&&Number(state.data.targetPlanningVersion)>=5);}
function targetProjectLinksSupported(){return !!(state.data&&Number(state.data.targetPlanningVersion)>=4);}
function linkedProjectFor(plan){return plan.projectId&&hasModuleAccess("EXPENSES")?majorPlanById(plan.projectId):null;}
function goalProjectPanel(item,plan){
  if(!targetProjectLinksSupported()||!hasModuleAccess("EXPENSES"))return "";
  const project=linkedProjectFor(plan);
  if(!project){
    if(plan.projectId)return '<div class="goal-project-card"><strong>Linked project unavailable</strong><small>Review the link in Edit target.</small></div>';
    if(!mayDelete(item)||item.category==="Savings")return "";
    return '<div class="goal-project-setup"><div><strong>Connect project expenses</strong><small>Track paid and planned amounts from the expense register.</small></div><div class="goal-project-actions">'+(isAdmin()?'<button type="button" class="primary-button" data-action="create-target-project" data-id="'+h(item.id)+'">＋ Create project</button>':'')+'<button type="button" class="secondary-button" data-action="link-target-project" data-id="'+h(item.id)+'">Link existing</button></div></div>';
  }
  const calc=majorPlanTotals(project),budget=Number(item.targetAmount||0),remaining=budget-calc.paid,after=remaining-calc.planned,used=budget?Math.round(100*calc.paid/budget):0,committed=budget?Math.min(100,Math.max(0,100*calc.planned/budget)):0,bar=Math.max(0,Math.min(100,used));
  const mapped=new Set(plan.phases.map(p=>p.projectPhaseId).filter(Boolean));
  let mappedPaid=0,mappedPlanned=0;mapped.forEach(id=>{const value=projectRegisterTotals(project.id,id);mappedPaid+=value.paid;mappedPlanned+=value.planned;});
  const unassignedPaid=Math.round((calc.paid-mappedPaid)*100)/100,unassignedPlanned=Math.round((calc.planned-mappedPlanned)*100)/100,manual=allocatedSpend(plan.phases);
  const actions='<div class="goal-project-actions">'+(activeQuickExpenseProject(project.id)?'<button type="button" class="primary-button" data-action="goal-project-paid" data-id="'+h(project.id)+'">＋ Expense</button><button type="button" class="secondary-button" data-action="goal-project-planned" data-id="'+h(project.id)+'">＋ Planned</button>':'')+'<button type="button" class="secondary-button" data-action="goal-project-ledger" data-id="'+h(project.id)+'">▤ Register</button><button type="button" class="tiny-button" data-action="print-major-plan" data-id="'+h(project.id)+'">Print</button>'+(isAdmin()?'<button type="button" class="secondary-button" data-action="edit-major-plan" data-id="'+h(project.id)+'">✎ Expense project</button>':"")+'</div>';
  return '<section class="goal-project-card"><div class="goal-project-heading"><div><small>LINKED EXPENDITURE</small><strong>'+h(project.name)+'</strong></div><span class="target-chip target-tone-'+(after<0?"red":"teal")+'">'+(after<0?"Over budget":used+"% paid")+'</span></div><div class="project-balance-grid"><div><small>Paid actual</small><strong>'+h(money(calc.paid))+'</strong></div><div><small>Planned payments</small><strong>'+h(money(calc.planned))+'</strong></div><div><small>Budget remaining</small><strong>'+h(money(remaining))+'</strong></div><div class="'+(after<0?"project-balance-alert":"")+'"><small>After planned payments</small><strong>'+h(money(after))+'</strong></div></div><div class="project-spend-track" aria-label="'+h(used+"% paid")+'"><i style="width:'+bar+'%"></i><b style="width:'+Math.min(100-bar,committed)+'%"></b></div><div class="project-metric-legend"><span>● Paid</span><span>● Planned</span><span>Goal budget '+h(money(budget))+'</span></div>'+(project.proposedAmount!==item.targetAmount&&Number(project.proposedAmount)!==budget?'<small class="project-link-note">Expense project budget '+h(money(project.proposedAmount))+' differs from this goal budget.</small>':"")+(unassignedPaid||unassignedPlanned?'<small class="project-link-note">Not mapped to work phases: '+h(money(unassignedPaid))+' paid · '+h(money(unassignedPlanned))+' planned.</small>':"")+(manual?'<small class="project-link-note">Earlier manual allocation '+h(money(manual))+' is retained separately and excluded from these register totals.</small>':"")+actions+'</section>';
}
function fillTargetProjectSelect(selected){
  const enabled=targetProjectLinksSupported()&&hasModuleAccess("EXPENSES"),el=$("targetProjectSelect");
  $("targetProjectField").classList.toggle("hidden",!enabled);
  el.disabled=!enabled;
  const linkedElsewhere=new Set(enabled?state.data.targets.filter(t=>t.id!==$("targetEditId").value).map(t=>targetPlanFor(t).projectId).filter(Boolean):[]);
  const choices=enabled?(state.data.majorPlans||[]).filter(p=>p.id===selected||(!linkedElsewhere.has(p.id)&&String(p.status||"ACTIVE").toUpperCase()==="ACTIVE")):[];
  el.innerHTML='<option value="">No linked project</option>'+choices.map(p=>'<option value="'+h(p.id)+'">'+h(p.name)+'</option>').join("");
  if(selected&&!choices.some(p=>p.id===selected))el.add(new Option("Existing linked project",selected));
  el.value=selected||"";
}
function changeTargetProject(){
  const phases=targetEditorPhases(),projectId=$("targetProjectSelect").value,available=majorPlanPhases(projectId,true),used=new Set();
  phases.forEach(p=>{const matches=available.filter(row=>normalize(row.name)===normalize(p.title)&&!used.has(row.id));p.projectPhaseId=matches.length===1?matches[0].id:"";if(p.projectPhaseId)used.add(p.projectPhaseId);});
  renderTargetPhaseEditor(phases);
}
// Work status and budget are independent. An overdue task also makes its phase overdue.
function phaseIsOverdue(phase,today){
  return phase.status!=="COMPLETED"&&((!!phase.dueDate&&phase.dueDate<today)||(phase.tasks||[]).some(t=>t.status!=="COMPLETED"&&t.dueDate&&t.dueDate<today));
}
function phaseMatchesWorkFilter(phase,filter,today){
  return !filter||(filter==="OVERDUE"?phaseIsOverdue(phase,today):phase.status===filter);
}
function checklistPhaseState(tasks){
  const done=tasks.filter(t=>t.status==="COMPLETED").length;
  return {status:!tasks.length?"PLANNED":done===tasks.length?"COMPLETED":tasks.some(t=>t.status!=="PLANNED")?"IN_PROGRESS":"PLANNED",progress:tasks.length?Math.round(100*done/tasks.length):0};
}
function overallPhaseStatus(phases,fallback){
  return !phases.length?fallback:phases.every(p=>p.status==="COMPLETED")?"COMPLETED":phases.every(p=>p.status==="PLANNED")?"PLANNED":"IN_PROGRESS";
}
function phasePendingTimeline(phases){
  const pending=[];
  phases.forEach((p,index)=>{
    if(p.status==="COMPLETED")return;
    const tasks=(p.tasks||[]).filter(t=>t.status!=="COMPLETED");
    if(tasks.length)tasks.forEach(t=>pending.push({index,title:t.title,phase:p.title,date:t.dueDate||p.dueDate||"",status:t.status}));
    else pending.push({index,title:p.title,phase:"",date:p.dueDate||"",status:p.status});
  });
  return pending.sort((a,b)=>(a.date||"9999").localeCompare(b.date||"9999")||Number(b.status==="IN_PROGRESS")-Number(a.status==="IN_PROGRESS")||a.index-b.index);
}
function targetWorkOverview(item,plan,today){
  if(!plan.phases.length)return "";
  const counts=[["PLANNED","Planned","planned"],["IN_PROGRESS","In progress","working"],["COMPLETED","Done","done"],["OVERDUE","Overdue","late"]].map(([key,label,tone])=>'<div class="work-count work-count-'+tone+'"><strong>'+plan.phases.filter(p=>phaseMatchesWorkFilter(p,key,today)).length+'</strong><small>'+label+'</small></div>').join("");
  const upcoming=phasePendingTimeline(plan.phases);
  const timeline=upcoming.slice(0,3).map((entry,i)=>{
    const due=targetDueInfo(entry.date,today,false);
    return '<li class="work-timeline-'+due.tone+'"><span class="work-timeline-dot"></span><div><strong>'+h(entry.title)+'</strong>'+(entry.phase?'<small>'+h(entry.phase)+'</small>':"")+'</div><div class="work-timeline-date"><span>'+h(due.label)+'</span>'+(entry.date?'<small>'+h(formatDate(entry.date))+'</small>':"")+'</div>'+(mayDelete(item)&&targetSubprojectsSupported()?'<button type="button" class="work-next-update" data-action="quick-phase-progress" data-id="'+h(item.id)+'" data-phase-index="'+entry.index+'" aria-label="Update '+h(entry.title)+'">Update</button>':"")+'</li>';
  }).join("");
  return '<div class="work-counts">'+counts+'</div>'+(upcoming.length?'<details class="work-timeline" open><summary><strong>Next work &amp; deadlines</strong><span>'+upcoming.length+' pending</span></summary><ul>'+timeline+'</ul>'+(upcoming.length>3?'<small class="work-more-pending">Showing the next 3; see all sub-projects below.</small>':"")+'</details>':'<div class="work-all-done">✓ All work completed</div>');
}
function targetProgressHistory(plan){
  if(!plan.history||!plan.history.length)return "";
  return '<details class="work-history"><summary>Progress history <span>'+plan.history.length+'</span></summary><ul>'+plan.history.slice().reverse().map(e=>'<li><div><strong>'+h(e.title)+'</strong><small>'+h(e.at?formatDate(e.at.slice(0,10)):"")+'</small></div><span>'+h(e.status==="PLANNED"?"Planned":targetPlanLabel(e.status))+' · '+e.progress+'%</span></li>').join("")+'</ul></details>';
}
function phaseBudgetNote(phase,actual,planned){
  if(!(phase.budget>0)||actual===null)return "";
  const remaining=Math.round((phase.budget-actual-(planned||0))*100)/100;
  return '<small class="phase-budget-variance '+(remaining<0?"over":"within")+'">'+h(money(Math.abs(remaining)))+(remaining<0?" over budget":" left")+(planned?" after planned":"")+'</small>';
}
function openQuickPhase(id,index,start){
  const item=state.data.targets.find(t=>t.id===id);if(!item||!mayDelete(item)||!hasModuleAccess("TARGETS")||!targetSubprojectsSupported())return;
  const plan=targetPlanFor(item),phase=plan.phases[index];if(!phase)return;
  state.quickTargetPhase={id,index,updatedAt:String(item.updatedAt||""),plan};
  $("phaseQuickTitle").textContent=phase.title;
  $("phaseQuickProject").textContent=item.title+(phase.dueDate?" · Due "+formatDate(phase.dueDate):"");
  $("phaseQuickState").value=phase.status;$("phaseQuickPercent").value=phase.progress;
  const tasks=phase.tasks||[],derived=checklistPhaseState(tasks);
  $("phaseQuickAuto").checked=!!tasks.length&&derived.status===phase.status&&derived.progress===phase.progress;
  $("phaseQuickAutoField").classList.toggle("hidden",!tasks.length);
  $("phaseQuickTasks").innerHTML=tasks.length?'<h4>Work items</h4>'+tasks.map((t,i)=>'<label class="phase-quick-task"><span><strong>'+h(t.title)+'</strong>'+(t.dueDate?'<small>Due '+h(formatDate(t.dueDate))+'</small>':"")+'</span><select data-quick-task-index="'+i+'" aria-label="'+h(t.title)+' status">'+["PLANNED","IN_PROGRESS","COMPLETED"].map(k=>'<option value="'+k+'"'+(t.status===k?" selected":"")+'>'+h(k==="PLANNED"?"Planned":targetPlanLabel(k))+'</option>').join("")+'</select></label>').join(""):"";
  if(start){$("phaseQuickAuto").checked=false;$("phaseQuickState").value="IN_PROGRESS";$("phaseQuickPercent").value=0;}
  renderQuickPhasePreview();openDialog("phaseQuickDialog");
}
function quickPhaseTasks(){
  const draft=state.quickTargetPhase;if(!draft)return [];
  return (draft.plan.phases[draft.index].tasks||[]).map((t,i)=>({...t,status:$("phaseQuickTasks").querySelector('[data-quick-task-index="'+i+'"]').value}));
}
function renderQuickPhasePreview(){
  const tasks=quickPhaseTasks(),automatic=tasks.length>0&&$("phaseQuickAuto").checked,status=$("phaseQuickState"),percent=$("phaseQuickPercent"),derived=checklistPhaseState(tasks);
  if(automatic){status.value=derived.status;percent.value=derived.progress;}
  percent.disabled=automatic;
  all("[data-quick-status]",$("phaseQuickStatus")).forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.quickStatus===status.value)));
  const n=Number(percent.value),valid=percent.value!==""&&Number.isInteger(n)&&n>=0&&n<=100,blocked=status.value==="COMPLETED"&&tasks.some(t=>t.status!=="COMPLETED");
  const shown=valid?n:0;
  $("phaseQuickProgressText").textContent=shown+"% · "+(status.value==="PLANNED"?"Planned":targetPlanLabel(status.value));
  $("phaseQuickFill").style.width=shown+"%";
  $("phaseQuickHint").textContent=blocked?"Finish all work items before completing this sub-project.":tasks.length?tasks.filter(t=>t.status==="COMPLETED").length+" of "+tasks.length+" work items completed.":"Progress tracks actual work, not spending.";
  $("phaseQuickHint").classList.toggle("work-hint-error",blocked);
  $("phaseQuickSave").disabled=!valid||blocked;
}
async function saveQuickPhase(event){
  event.preventDefault();const draft=state.quickTargetPhase;
  if(!draft||$("phaseQuickSave").disabled||!hasModuleAccess("TARGETS")||!targetSubprojectsSupported())return;
  const item=state.data.targets.find(t=>t.id===draft.id);
  if(!item||!mayDelete(item))return;
  if(String(item.updatedAt||"")!==draft.updatedAt)return toast("This project changed. Close and reopen the update.","error");
  const status=$("phaseQuickState").value,progress=Number($("phaseQuickPercent").value),tasks=quickPhaseTasks();
  if(!Number.isInteger(progress)||progress<0||progress>100||status==="COMPLETED"&&tasks.some(t=>t.status!=="COMPLETED"))return;
  const plan=normalizeTargetPlan({...draft.plan,version:targetAllocationSupported()?6:targetMonitoringSupported()?5:draft.plan.version,historicalSpent:historicalAmount(draft.plan)});
  Object.assign(plan.phases[draft.index],{status,progress,tasks});
  plan.status=overallPhaseStatus(plan.phases,plan.status);
  $("phaseQuickSave").disabled=true;
  try{await mutate("updateTargetPlan",{id:item.id,title:item.title,targetAmount:item.targetAmount,category:item.category,dueDate:item.dueDate,ownerId:item.ownerId,notes:item.notes||"",plan,createMissingExpensePhases:false,expectedUpdatedAt:draft.updatedAt},"Work progress updated.","phaseQuickDialog");}
  finally{if($("phaseQuickDialog").open)renderQuickPhasePreview();else $("phaseQuickSave").disabled=false;}
}
function historicalAmount(plan){
  return Number(plan&&plan.version)>=6?Math.max(0,Number(plan.historicalSpent)||0):allocatedSpend(plan&&plan.phases||[]);
}
function earlierSpendingMetrics(item,plan){
  const recorded=targetFunding(item).saved,earlier=historicalAmount(plan),assigned=allocatedSpend(plan.phases||[]);
  return {recorded,earlier,assigned,unassigned:Math.round((earlier-assigned)*100)/100,unclassified:Math.round((recorded-earlier)*100)/100};
}
function projectSpendingOverview(item,plan){
  const m=earlierSpendingMetrics(item,plan),edit=mayDelete(item),project=linkedProjectFor(plan),ledger=project?majorPlanTotals(project):null;
  // Legacy manual allocations may overlap with the register. Never combine until confirmed separately.
  const totalKnown=(!plan.projectId||!!ledger)&&(m.earlier===0||!plan.projectId);
  const paid=m.earlier+(ledger?Number(ledger.paid):0),planned=ledger?Number(ledger.planned):0,budget=Number(item.targetAmount)||0,remaining=budget-paid-planned;
  const metrics=[["Earlier paid",m.earlier,"purple"],["Assigned to work",m.assigned,"teal"],["Earlier paid · unassigned",m.unassigned,"amber"],["Recorded · not classified as earlier paid",m.unclassified,"neutral"]];
  const progress=m.earlier>0?Math.max(0,Math.min(100,100*m.assigned/m.earlier)):0;
  return '<section class="earlier-overview"><div class="earlier-overview-head"><strong>Spending &amp; allocation</strong><span class="target-chip target-tone-'+(m.unassigned>0||m.unclassified>0?'amber':'green')+'">'+(m.unassigned>0?'To assign':m.unclassified>0?'Review recorded amount':'Reviewed')+'</span></div>'+
    (edit?'<button type="button" class="primary-button earlier-call" data-action="allocate-earlier" data-id="'+h(item.id)+'">✎ Allocate earlier spending</button>':'')+
    '<div class="earlier-metrics">'+metrics.map(([label,value,tone])=>'<div class="earlier-metric earlier-'+tone+'"><small>'+h(label)+'</small><strong>'+h(money(value))+'</strong></div>').join("")+'</div>'+
    (m.earlier>0?'<div class="earlier-track" role="progressbar" aria-label="Earlier spending allocated" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(progress)+'"><i style="width:'+progress+'%"></i></div>':'')+
    (totalKnown?'<div class="earlier-combined"><div><small>Confirmed paid'+(ledger?' · register':'')+'</small><strong>'+h(money(paid))+'</strong></div><div><small>'+ (remaining<0?'Over budget after planned':'Budget left · confirmed only')+'</small><strong class="'+(remaining<0?'earlier-negative':'')+'">'+h(money(Math.abs(remaining)))+'</strong></div></div>':plan.projectId?'<small class="earlier-note">Earlier and register payments are shown separately to avoid counting a payment twice.</small>':'')+
    (plan.allocationHistory&&plan.allocationHistory.length?'<details class="earlier-history"><summary>Allocation history</summary><ul>'+plan.allocationHistory.slice().reverse().map(e=>'<li><span>'+h(formatDate(e.at.slice(0,10)))+'</span><strong>'+h(money(e.allocated))+' of '+h(money(e.amount))+'</strong></li>').join("")+'</ul></details>':'')+
    '<small class="earlier-note">Only amounts not already entered in the expense register belong here. Work progress is tracked separately.</small></section>';
}
function openEarlierSpending(id){
  const item=state.data.targets.find(t=>t.id===id);
  if(!item||!mayDelete(item)||!targetAllocationSupported()||!hasModuleAccess("TARGETS"))return;
  const plan=targetPlanFor(item),m=earlierSpendingMetrics(item,plan);
  state.earlierSpending={item,plan,recorded:m.recorded,updatedAt:String(item.updatedAt||"")};
  $("earlierSpendForm").reset();$("earlierSpendRows").replaceChildren();
  $("earlierSpendTitle").textContent=item.title;
  $("earlierSpendRecorded").textContent=money(m.recorded);
  $("earlierSpendTotal").max=String(m.recorded);
  $("earlierSpendTotal").value=String(m.earlier);
  $("earlierSpendConfirm").checked=false;
  const ledger=linkedProjectFor(plan);
  $("earlierSpendLedger").textContent=ledger?"Register already contains "+money(majorPlanTotals(ledger).paid)+" paid. Do not include it in the amount below.":plan.projectId?"The linked register is not visible to you. Confirm only spending you know is not recorded there.":"Use this for earlier payments only; no new expense or contribution will be created.";
  plan.phases.forEach(appendEarlierSpendRow);
  renderEarlierSpendSummary();openDialog("earlierSpendDialog");
}
function appendEarlierSpendRow(p){
  const list=$("earlierSpendRows");if(list.children.length>=24)return;
  const row=document.createElement("article"),spent=phaseSpend(p.details);
  row.className="earlier-row";row._phase={...p};
  row.innerHTML='<div class="earlier-row-heading"><span class="earlier-row-status target-tone-'+(p.status==="COMPLETED"?"green":p.status==="IN_PROGRESS"?"teal":"neutral")+'">'+h(p.status==="PLANNED"?"Planned":targetPlanLabel(p.status))+'</span>'+(p.phaseKey||p.title&&state.earlierSpending.plan.phases.includes(p)?'<small>Existing work</small>':'<button type="button" class="tiny-button" data-remove-earlier aria-label="Remove new row">×</button>')+'</div>'+
    '<label>What was it used for?<input class="earlier-name" required maxlength="80" value="'+h(p.title||"")+'" placeholder="e.g. Roofing"></label>'+
    '<div class="earlier-row-money"><label>Earlier paid<input class="earlier-amount" type="number" min="0" max="100000000000" step="0.01" inputmode="decimal" placeholder="0.00" value="'+h(spent.amount||"")+'"></label><label>Planned budget<input class="earlier-budget" type="number" min="0" max="100000000000" step="0.01" inputmode="decimal" placeholder="0.00" value="'+h(p.budget||"")+'"></label></div>'+
    '<label>Work / payment details<textarea class="earlier-details" rows="2" maxlength="300" placeholder="Materials, labour, contractor, bill reference…">'+h(spent.notes)+'</textarea></label>';
  list.appendChild(row);
}
function earlierSpendRows(){
  return all(".earlier-row",$("earlierSpendRows")).map(row=>({...row._phase,title:row.querySelector(".earlier-name").value.trim(),budget:row.querySelector(".earlier-budget").value,details:phaseSpendText(row.querySelector(".earlier-amount").value,row.querySelector(".earlier-details").value)}));
}
function renderEarlierSpendSummary(){
  const draft=state.earlierSpending;if(!draft)return;
  const phases=earlierSpendRows(),assigned=allocatedSpend(phases),total=Number($("earlierSpendTotal").value),left=Math.round((total-assigned)*100)/100;
  $("earlierSpendAssigned").textContent=money(assigned);$("earlierSpendLeft").textContent=money(Math.abs(left));$("earlierSpendLeftLabel").textContent=left<0?"Over-assigned":"Still to assign";
  $("earlierSpendLeftBox").classList.toggle("earlier-negative",left<0);
  $("earlierSpendUnclassified").textContent=money(Math.max(0,Math.round((draft.recorded-total)*100)/100));
  $("earlierSpendFill").style.width=(total>0?Math.max(0,Math.min(100,100*assigned/total)):0)+"%";
  $("earlierSpendTemplate").disabled=phases.length>0;$("earlierSpendAdd").disabled=phases.length>=24;
  const fields=all("input,textarea",$("earlierSpendForm")).filter(e=>e.type!=="checkbox");
  const valid=fields.every(e=>e.checkValidity())&&phases.every(p=>p.title&&p.details.length<=300)&&total>=0&&total<=draft.recorded+0.004&&left>=0;
  $("earlierSpendHint").textContent=left<0?"Reduce an allocation or increase the confirmed earlier paid amount.":!valid?"Check that amounts and work names are valid.":left>0?"You can save now and assign the remaining amount later.":"All confirmed earlier spending is assigned.";
  $("earlierSpendSave").disabled=!valid||!$("earlierSpendConfirm").checked;
}
async function saveEarlierSpending(event){
  event.preventDefault();const draft=state.earlierSpending;
  if(!draft||$("earlierSpendSave").disabled||!targetAllocationSupported()||!hasModuleAccess("TARGETS"))return;
  const item=state.data.targets.find(t=>t.id===draft.item.id);
  if(!item||!mayDelete(item))return;
  if(String(item.updatedAt||"")!==draft.updatedAt||targetFunding(item).saved!==draft.recorded)return toast("Project amounts changed. Close and reopen this editor.","error");
  const phases=earlierSpendRows(),historicalSpent=Number($("earlierSpendTotal").value);
  const plan=normalizeTargetPlan({...draft.plan,version:6,phases,historicalSpent});
  $("earlierSpendSave").disabled=true;
  try{await mutate("updateTargetPlan",{id:item.id,title:item.title,targetAmount:item.targetAmount,dueDate:item.dueDate,category:item.category,ownerId:item.ownerId,notes:item.notes||"",plan,confirmEarlierSpending:true,createMissingExpensePhases:false,expectedUpdatedAt:draft.updatedAt},"Earlier spending saved. No new expense was created.","earlierSpendDialog");}
  finally{if($("earlierSpendDialog").open)renderEarlierSpendSummary();}
}

// Project details: read-only snapshot drawn only from the modules the signed-in member can access.
function projectReviewModel(item,plan,ledger,today,phaseTotals){
  const funding=targetFunding(item),earlier=earlierSpendingMetrics(item,plan),work=targetPhaseMetrics(plan,item.targetAmount);
  const round=v=>Math.round(v*100)/100;
  const phases=plan.phases.map((p,index)=>{
    const prior=phaseSpend(p.details),linked=p.projectPhaseId&&phaseTotals&&Object.prototype.hasOwnProperty.call(phaseTotals,p.projectPhaseId)?phaseTotals[p.projectPhaseId]:null;
    return {index,title:p.title,status:p.status,progress:p.progress,budget:p.budget,earlier:prior.amount,notes:prior.notes,started:p.startDate,due:p.dueDate,completed:p.completedAt||"",overdue:phaseIsOverdue(p,today),tasks:p.tasks||[],linked};
  });
  const counts={planned:phases.filter(p=>p.status==="PLANNED").length,progress:phases.filter(p=>p.status==="IN_PROGRESS").length,completed:phases.filter(p=>p.status==="COMPLETED").length,overdue:phases.filter(p=>p.overdue).length};
  const entries=ledger?(ledger.entries||[]).filter(e=>["PAID","PLANNED"].includes(e.status)&&Number.isFinite(Number(e.amount))):[];
  // The server's complete register totals take precedence over the loaded transaction window.
  const planned=entries.filter(e=>e.status==="PLANNED").sort((a,b)=>(a.date||"9999").localeCompare(b.date||"9999"));
  const paid=entries.filter(e=>e.status==="PAID").sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  const validDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||"");
  const due=[];let overdueTotal=0,dueThirty=0;
  planned.forEach(e=>{
    const days=validDay(e.date)?Math.round((Date.parse(e.date+"T00:00:00Z")-Date.parse(today+"T00:00:00Z"))/86400000):null;
    if(days!==null&&days<0)overdueTotal+=Math.round(Number(e.amount)*100);
    if(days!==null&&days>=0&&days<=30)dueThirty+=Math.round(Number(e.amount)*100);
    due.push({...e,days});
  });
  const ledgerVisible=!!ledger,linkedUnavailable=!!plan.projectId&&!ledgerVisible;
  const mappedKeys=new Set(phases.filter(p=>p.linked).map(p=>plan.phases[p.index].projectPhaseId));
  let mappedPaid=0,mappedPlanned=0;
  if(ledgerVisible)mappedKeys.forEach(key=>{mappedPaid+=Number(phaseTotals[key].paid||0);mappedPlanned+=Number(phaseTotals[key].planned||0);});
  const detailPartial=ledgerVisible&&(Number(ledger.count)>entries.length||Math.abs(round(paid.reduce((s,e)=>s+Number(e.amount),0))-Number(ledger.paid))>0.004||Math.abs(round(planned.reduce((s,e)=>s+Number(e.amount),0))-Number(ledger.planned))>0.004);
  return {item,plan,today,funding,earlier,work,phases,counts,next:phasePendingTimeline(plan.phases),ledger:ledgerVisible?{paid:ledger.paid,planned:ledger.planned,count:ledger.count,budget:ledger.budget,remaining:round(funding.target-ledger.paid-ledger.planned),unmappedPaid:round(ledger.paid-mappedPaid),unmappedPlanned:round(ledger.planned-mappedPlanned)}:null,linkedUnavailable,detailPartial,paid,due,overdueTotal:overdueTotal/100,dueThirty:dueThirty/100};
}
function currentProjectReview(id){
  if(!state.data||!hasModuleAccess("TARGETS"))return null;
  const item=(state.data.targets||[]).find(t=>t.id===id);if(!item)return null;
  const plan=targetPlanFor(item),project=linkedProjectFor(plan),ledger=project?majorPlanTotals(project):null,phaseTotals=Object.create(null);
  if(project)plan.phases.forEach(p=>{const q=p.projectPhaseId&&majorPlanPhaseById(p.projectPhaseId);if(q&&q.majorPlanId===project.id)phaseTotals[p.projectPhaseId]=projectRegisterTotals(project.id,p.projectPhaseId);});
  const result=projectReviewModel(item,plan,ledger,todayIso(),phaseTotals);
  result.edit=mayDelete(item);result.project=project;result.stale=!!state.dataStale;result.localPlan=!targetPlansSynced()||(!item.planJson&&!!localTargetPlan(item));
  return result;
}
function reviewMoney(label,value,tone){
  return '<div class="review-metric review-'+tone+'"><small>'+h(label)+'</small><strong>'+h(value===null?"—":money(value))+'</strong></div>';
}
function reviewDate(value){return value?formatEnglishDate(value):"No date";}
function reviewAction(action,label,extra){
  return '<button type="button" class="review-action" data-review-action="'+action+'" '+(extra||"")+'>'+h(label)+'</button>';
}
function projectReviewSections(r,print){
  const f=r.funding,e=r.earlier,w=r.work,c=r.counts,l=r.ledger,item=r.item,plan=r.plan,showActions=!print;
  const tone=plan.status==="COMPLETED"?"green":plan.status==="IN_PROGRESS"?"teal":"purple";
  const sections={};
  const status=plan.status==="PLANNED"?"Planned":targetPlanLabel(plan.status);
  const remainingKnown=!plan.projectId&&plan.version>=6;
  const remaining=remainingKnown?Math.round((f.target-e.earlier)*100)/100:null;
  const notices=[];
  if(r.localPlan)notices.push("Work plan is stored only on this device.");
  if(r.stale)notices.push("This is the last loaded snapshot. Refresh before relying on amounts.");
  if(e.unclassified>0&&item.category!=="Savings")notices.push(money(e.unclassified)+" of recorded funding is not classified as earlier spending.");
  if(e.unassigned>0)notices.push(money(e.unassigned)+" of earlier spending still needs a work item.");
  if(l&&e.earlier>0)notices.push("Earlier spending and expense-register payments are separate to prevent double-counting. The register balance excludes earlier spending.");
  if(r.linkedUnavailable)notices.push("Linked expense details are unavailable to this account. No register totals are inferred.");
  if(l&&Math.abs(Number(l.budget)-f.target)>0.004)notices.push("Linked expense-project budget: "+money(l.budget)+". The balance here uses the family target budget.");
  const summary='<div class="review-hero"><div><small>Work completion</small><strong>'+w.progress+'%</strong><span>'+h(w.done+" of "+w.count+" sub-projects completed")+'</span></div><span class="review-status review-'+tone+'">'+h(status)+'</span><div class="review-track" role="progressbar" aria-label="Work completion" aria-valuenow="'+w.progress+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+w.progress+'%"></i></div><div class="review-hero-bottom"><span>'+h(targetDueInfo(item.dueDate,r.today,plan.status==="COMPLETED").label)+'</span><span>Due '+h(reviewDate(item.dueDate))+'</span></div></div>'
    +'<div class="review-counts">'+[["Planned",c.planned,"purple"],["In progress",c.progress,"teal"],["Completed",c.completed,"green"],["Overdue",c.overdue,"red"]].map(([label,n,t])=>'<div class="review-'+t+'"><strong>'+n+'</strong><small>'+label+'</small></div>').join("")+'</div>'
    +'<h4>Project finances</h4><div class="review-metrics">'+reviewMoney("Target budget",f.target,"purple")+reviewMoney("Recorded contributions",f.saved,"teal")+reviewMoney(plan.version>=6?"Earlier expenditure confirmed":"Earlier expenditure allocated",e.earlier,"purple")+reviewMoney("Assigned to sub-projects",e.assigned,"teal")+reviewMoney("Earlier paid · unassigned",e.unassigned,"amber")+reviewMoney("Phase budgets",w.budget,"neutral")+(l?reviewMoney("Register paid",l.paid,"green")+reviewMoney("Register planned",l.planned,"amber")+reviewMoney(l.remaining<0?"Register over budget after planned":"Register budget left after planned",Math.abs(l.remaining),l.remaining<0?"red":"neutral"):remainingKnown?reviewMoney(remaining<0?"Earlier spending over budget":"Budget left · earlier payments only",Math.abs(remaining),remaining<0?"red":"neutral"):"")+reviewMoney(w.overallocated?"Phase budgets over target":"Budget not yet planned",w.overallocated||w.unallocated,w.overallocated?"red":"neutral")+'</div>'
    +(notices.length?'<div class="review-alerts">'+notices.map(n=>'<p>'+h(n)+'</p>').join("")+'</div>':"")
    +(showActions&&r.edit?'<div class="review-actions">'+(targetAllocationSupported()?reviewAction("allocate","✎ Allocate earlier spending"):"")+reviewAction("plan","▤ Edit work plan")+reviewAction("goal","✎ Edit target amount")+'</div>':"")
    +'<h4>Next work</h4>'+(r.next.length?'<div class="review-list">'+r.next.slice(0,5).map(p=>'<div class="review-list-row"><div><strong>'+h(p.title)+'</strong><small>'+h((p.phase?p.phase+" · ":"")+reviewDate(p.date))+'</small></div><span class="review-status review-'+h(targetDueInfo(p.date,r.today,false).tone)+'">'+h(targetDueInfo(p.date,r.today,false).label)+'</span></div>').join("")+'</div>'+(r.next.length>5?'<p class="review-note">Next five of '+r.next.length+' pending work items; all sub-projects are in Work plan.</p>':""):'<p class="review-note">'+(w.count?"No pending work items.":"No work plan yet.")+'</p>')
    +(item.notes?'<p class="review-note review-project-note">'+h(item.notes)+'</p>':"");
  sections.overview=summary+(r.project?projectResponsibilityMarkup(r.project,print):"");
  sections.work='<h4>Sub-projects · '+w.count+'</h4><p class="review-note">Work status is independent of money spent.</p>'+(!r.phases.length?'<p class="review-empty">No sub-projects yet.</p>':r.phases.map(p=>{
    const t=p.status==="COMPLETED"?"green":p.status==="IN_PROGRESS"?"teal":"purple",taskDone=p.tasks.filter(t=>t.status==="COMPLETED").length;
    return '<article class="review-phase"><div class="review-phase-heading"><strong>'+h(p.title)+'</strong><span class="review-status review-'+t+'">'+h(p.status==="PLANNED"?"Planned":targetPlanLabel(p.status))+'</span></div><div class="review-phase-progress"><div class="review-track"><i style="width:'+p.progress+'%"></i></div><strong>'+p.progress+'%</strong></div><div class="review-phase-meta"><span>Start '+h(reviewDate(p.started))+'</span><span class="'+(p.overdue?"review-overdue":"")+'">Due '+h(reviewDate(p.due))+'</span>'+(p.completed?'<span>Done '+h(reviewDate(p.completed))+'</span>':"")+'</div><div class="review-phase-money">'+reviewMoney("Planned budget",p.budget||0,"neutral")+reviewMoney("Earlier spent",p.earlier,"purple")+(p.linked?reviewMoney("Register paid",p.linked.paid,"green")+reviewMoney("Register planned",p.linked.planned,"amber"):"")+'</div>'
      +(l&&!p.linked?'<small class="review-note">No matching register phase.</small>':"")+(p.notes?'<p class="review-phase-notes">'+h(p.notes)+'</p>':"")+(p.tasks.length?'<div class="review-tasks"><strong>'+taskDone+' / '+p.tasks.length+' tasks completed</strong>'+p.tasks.map(task=>'<div><span class="review-task-mark review-'+(task.status==="COMPLETED"?"green":task.status==="IN_PROGRESS"?"teal":"purple")+'">'+(task.status==="COMPLETED"?"✓":task.status==="IN_PROGRESS"?"◐":"○")+'</span><span>'+h(task.title)+'</span>'+(task.dueDate?'<small>'+h(reviewDate(task.dueDate))+'</small>':"")+'</div>').join("")+'</div>':"")+(showActions&&r.edit&&targetSubprojectsSupported()?reviewAction("progress","Update work", 'data-index="'+p.index+'"'):"")+'</article>';
  }).join(""))+(showActions&&r.edit?'<div class="review-actions">'+reviewAction("plan","＋ Manage sub-projects")+'</div>':"");
  const paymentList=(rows,planned)=>rows.length?'<div class="review-list">'+rows.map(p=>{
    const phase=majorPlanPhaseName(p.majorPlanPhaseId);
    return '<div class="review-payment"><div><strong>'+h(p.reason||p.sentTo||"Project payment")+'</strong><small>'+h(reviewDate(p.date)+(phase?" · "+phase:""))+'</small>'+(p.sentTo&&p.sentTo!==p.reason?'<small>'+h(p.sentTo)+'</small>':"")+(planned&&p.days!==null?'<span class="review-status review-'+(p.days<0?"red":p.days<=30?"amber":"neutral")+'">'+h(p.days<0?Math.abs(p.days)+"d overdue":p.days===0?"Due today":p.days+"d left")+'</span>':"")+'</div><div class="review-payment-right"><strong>'+h(money(p.amount))+'</strong>'+(showActions&&planned&&mayDelete(p)?reviewAction("paid","✓ Mark paid",'data-payment="'+h(p.id)+'"'):"")+'</div></div>';
  }).join("")+'</div>':'<p class="review-note">No '+(planned?"planned":"paid")+' entries in the loaded register.</p>';
  sections.payments=!l?'<h4>Project payments</h4><p class="review-empty">'+(r.linkedUnavailable?"Linked expense register is unavailable.":"Connect an expense project to track paid and planned transactions.")+'</p>'+(showActions&&!r.linkedUnavailable&&r.edit&&hasModuleAccess("EXPENSES")&&targetProjectLinksSupported()?'<div class="review-actions">'+(isAdmin()?reviewAction("create","＋ Create expense project"):"")+reviewAction("link","Link existing project")+'</div>':""):
    '<h4>Payment monitor</h4><div class="review-metrics">'+reviewMoney("Register paid",l.paid,"green")+reviewMoney("All register planned",l.planned,"amber")+reviewMoney("Overdue · loaded entries",r.overdueTotal,"red")+reviewMoney("Next 30 days · loaded entries",r.dueThirty,"purple")+'</div>'
    +(r.detailPartial?'<p class="review-alerts">Register totals include all '+h(l.count)+' entries. This view contains '+(r.paid.length+r.due.length)+' loaded paid or planned entries. Upcoming and overdue subtotals are for loaded entries only.</p>':"")
    +((l.unmappedPaid||l.unmappedPlanned)?'<p class="review-alerts">Not mapped to work phases: '+h(money(l.unmappedPaid))+' paid · '+h(money(l.unmappedPlanned))+' planned.</p>':"")
    +(showActions?'<div class="review-actions">'+(activeQuickExpenseProject(r.project.id)?reviewAction("expense","＋ New expense")+reviewAction("planned","＋ Planned payment"):"")+reviewAction("ledger","Open expense register")+'</div>':"")
    +'<h4>Upcoming &amp; overdue payments</h4>'+paymentList(r.due.slice(0,10),true)+(r.due.length>10?'<p class="review-note">Showing first 10 of '+r.due.length+' loaded planned payments. Open the register for the rest.</p>':"")
    +'<h4>Recent paid expenses</h4>'+paymentList(r.paid.slice(0,10),false)+(r.paid.length>10?'<p class="review-note">Showing latest 10 of '+r.paid.length+' loaded paid expenses.</p>':"");
  return sections;
}
function showProjectReviewTab(tab){
  const dialog=$("projectReviewDialog"),body=$("projectReviewBody");
  if(!["overview","work","payments"].includes(tab))return;
  all("[data-review-tab]",dialog).forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.reviewTab===tab)));
  all("[data-review-panel]",body).forEach(p=>p.classList.toggle("hidden",p.dataset.reviewPanel!==tab));
  if(dialog.open)dialog.scrollTop=0;
}
function openProjectReview(id){
  const review=currentProjectReview(id);if(!review)return;
  $("projectReviewDialog").dataset.targetId=id;
  $("projectReviewTitle").textContent=review.item.title;
  $("projectReviewMeta").textContent=(review.item.category||"Project")+" · "+memberName(review.item.ownerId);
  const sections=projectReviewSections(review,false);
  $("projectReviewBody").innerHTML=Object.entries(sections).map(([key,markup])=>'<section data-review-panel="'+key+'">'+markup+'</section>').join("");
  $("projectReviewWorkTab").textContent="Work plan ("+review.work.count+")";
  showProjectReviewTab("overview");openDialog("projectReviewDialog");$("projectReviewDialog").scrollTop=0;
}
function handleProjectReviewAction(event){
  const button=event.target.closest("[data-review-action]");if(!button)return;
  const r=currentProjectReview($("projectReviewDialog").dataset.targetId);if(!r)return;
  const action=button.dataset.reviewAction,id=r.item.id;
  if(action==="print"){printProjectReview(id);return;}
  if(["allocate","goal","plan","progress","create","link"].includes(action)&&!r.edit)return;
  if(["create","link","expense","planned","ledger","paid"].includes(action)&&!hasModuleAccess("EXPENSES"))return;
  if(["expense","planned","ledger","paid"].includes(action)&&!r.project)return;
  if(action==="paid"){
    const p=r.due.find(e=>e.id===button.dataset.payment);if(!p||!mayDelete(p))return;
  }
  $("projectReviewDialog").close();
  if(action==="allocate")openEarlierSpending(id);
  else if(action==="goal")editTarget(id,false);
  else if(action==="plan")editTarget(id,true);
  else if(action==="progress")openQuickPhase(id,Number(button.dataset.index),false);
  else if(action==="create")createTargetProject(id);
  else if(action==="link"){editTarget(id);$("targetProjectSelect").focus();}
  else if(action==="expense")openGoalProjectExpense(r.project.id,"");
  else if(action==="planned")openMajorPlanExpense(r.project.id,true,"");
  else if(action==="ledger")openProjectLedger(r.project.id);
  else if(action==="paid")openPlannedPayment(button.dataset.payment);
}
function printProjectReview(id){
  const r=currentProjectReview(id);if(!r)return;
  const s=projectReviewSections(r,true),family=state.data.settings.familyName||"Our Family Hub";
  const win=window.open("","projectDetailsReport","width=1000,height=840");if(!win)return toast("Allow pop-ups to open the project report.","error");
  win.document.open();
  win.document.write('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+h(r.item.title)+' · Project review</title><style>@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{margin:0;background:#f1f4f6;color:#202336;font:12px/1.45 Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}main{background:white;padding:22px;max-width:820px;margin:auto}h1{font-size:24px;margin:3px 0}h2{font-size:17px;border-bottom:2px solid #5545a5;margin:20px 0 8px;padding-bottom:4px}h4{font-size:13px;margin:14px 0 6px}p{margin:6px 0}small{font-size:10px;color:#50566a;display:block}strong{display:block;overflow-wrap:anywhere}.review-hero{background:#e8e5f7;padding:12px;border-radius:10px;display:grid;grid-template-columns:1fr auto;gap:6px}.review-hero strong{font-size:22px}.review-track{height:7px;background:#d8d4e3;border-radius:6px;overflow:hidden;grid-column:1/-1}.review-track i{display:block;height:100%;background:#188b80}.review-hero-bottom{display:flex;justify-content:space-between;grid-column:1/-1}.review-counts,.review-metrics,.review-phase-money{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:8px 0}.review-metric,.review-counts>div{border:1px solid #dadce3;padding:8px;border-radius:7px}.review-metric strong{font-size:13px}.review-purple{background:#eeebfa;color:#49358a}.review-teal{background:#e2f3f0;color:#12675e}.review-green{background:#e6f5e9;color:#21633c}.review-amber{background:#fff4d9;color:#79520e}.review-red{background:#fce9e9;color:#9a2433}.review-neutral{background:#f2f3f7;color:#43495e}.review-status{font-size:10px;border-radius:20px;padding:4px 8px;align-self:start;display:inline-block;white-space:nowrap}.review-alerts{background:#fff5dd;padding:8px;border-left:3px solid #c88b27;margin:7px 0}.review-note,.review-empty{color:#616678;font-size:11px}.review-phase{padding:9px;border:1px solid #d9dde6;border-radius:8px;margin:8px 0;break-inside:avoid}.review-phase-heading,.review-list-row,.review-payment,.review-phase-progress{display:flex;gap:8px;justify-content:space-between;align-items:center}.review-phase-progress .review-track{flex:1}.review-phase-meta{display:flex;flex-wrap:wrap;gap:8px;font-size:10px;color:#555}.review-overdue{color:#a62c2c}.review-phase-notes{white-space:pre-wrap}.review-list-row,.review-payment{padding:7px 3px;border-bottom:1px solid #e1e2e8;break-inside:avoid}.review-payment-right{text-align:right}.review-tasks>div{display:flex;gap:5px;align-items:center;font-size:10px}.review-task-mark{padding:2px 5px;border-radius:4px}.review-tasks small{margin-left:auto}.print-tools{position:sticky;top:0;display:flex;justify-content:flex-end;gap:8px;background:white;padding:8px;border-bottom:1px solid #ddd}.print-tools button{background:#5545a5;color:white;border:0;padding:8px 14px;border-radius:7px}.foot{font-size:10px;color:#555;margin-top:14px}@media(max-width:560px){main{padding:12px}.review-metrics,.review-phase-money{grid-template-columns:repeat(2,minmax(0,1fr))}}@media print{body{background:white}main{padding:0}.print-tools{display:none}.review-metrics,.review-phase-money{grid-template-columns:repeat(4,minmax(0,1fr))}h2,h4{break-after:avoid}.review-metric,.review-counts,.review-hero{break-inside:avoid}}</style></head><body><div class="print-tools"><button onclick="window.close()">Close</button><button onclick="window.print()">Print / Save PDF</button></div><main><small>'+h(family)+' · Project review</small><h1>'+h(r.item.title)+'</h1><p>'+h(memberName(r.item.ownerId))+' · '+h(reviewDate(r.today))+'</p><h2>Overview</h2>'+s.overview+'<h2>Work plan</h2>'+s.work+'<h2>Payments</h2>'+s.payments+'<p class="foot">Read-only report · Earlier spending and register entries remain separate. Generated '+h(reviewDate(r.today))+' · FE '+h(FRONTEND_VERSION)+'</p></main></body></html>');
  win.document.close();try{win.opener=null;}catch(error){}
}

// Compact view: recorded funding, confirmed/allocated earlier spending and ledger
// payments are separate concepts. Never infer a hidden expense-register amount.
function targetPortfolioMetrics(item,plan,today,ledger){
  const funding=targetFunding(item),work=targetPhaseMetrics(plan,item.targetAmount);
  const saving=String(item.category||"").trim().toLowerCase()==="savings";
  const earlier=saving?null:earlierSpendingMetrics(item,plan);
  const late=plan.status!=="COMPLETED"&&plan.phases.some(p=>phaseIsOverdue(p,today));
  const due=targetDueInfo(item.dueDate,today,plan.status==="COMPLETED");
  return {saving,funding,work,earlier,due,late,ledger:!saving&&ledger?{paid:ledger.paid,planned:ledger.planned}:null,linkedUnavailable:!saving&&!!plan.projectId&&!ledger};
}
function clearTargetPortfolio(reset){
  if(!$("targetGrid"))return;
  ["targetGrid","targetSummary","targetViewCount","targetSyncNote"].forEach(id=>$(id).replaceChildren());
  $("targetGrid").classList.remove("target-portfolio-grid");
  if(reset){
    state.targetViewMode="portfolio";
    ["targetSearch","targetStatusFilter","targetWorkFilter"].forEach(id=>$(id).value="");
    $("targetSort").value="due";
  }
}
function setTargetViewMode(mode){
  if(!state.data||!hasModuleAccess("TARGETS"))return;
  state.targetViewMode=mode==="cards"?"cards":"portfolio";
  if(state.targetViewMode==="portfolio")$("targetWorkFilter").value="";
  renderTargets();
}
function openFullTargetCard(id){
  if(!state.data||!hasModuleAccess("TARGETS")||!(state.data.targets||[]).some(t=>t.id===id))return;
  state.targetViewMode="cards";
  ["targetSearch","targetStatusFilter","targetWorkFilter"].forEach(key=>$(key).value="");
  goTo("targets");
  requestAnimationFrame(()=>{
    const card=Array.from($("targetGrid").children).find(el=>el.dataset.targetId===id);
    if(card){card.setAttribute("tabindex","-1");card.focus({preventScroll:true});card.scrollIntoView({block:"start",behavior:"auto"});}
  });
}
function renderTargetPortfolioCard(entry,today){
  const x=entry.item,p=entry.plan,project=linkedProjectFor(p),ledger=project?projectRegisterTotals(project.id):null,m=targetPortfolioMetrics(x,p,today,ledger);
  const f=m.funding,w=m.work,e=m.earlier,edit=mayDelete(x),tone=p.status==="COMPLETED"?"green":p.status==="IN_PROGRESS"?"teal":"purple";
  const due=m.due,late=m.late&&due.tone!=="red";
  const status=m.saving?(f.funded?"Funded":"Funding"):p.status==="PLANNED"?"Planned":targetPlanLabel(p.status);
  const statusTone=m.saving?(f.funded?"green":"purple"):tone;
  const bar=(label,value,klass)=>'<div class="portfolio-track '+klass+'" role="progressbar" aria-label="'+h(label)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+value+'"><i style="width:'+value+'%"></i></div>';
  const work=m.saving?"":'<div class="portfolio-metric portfolio-work"><div class="portfolio-metric-head"><small>Work done</small><strong>'+w.progress+'%</strong></div>'+bar("Actual work completion",w.progress,"portfolio-work-track")+'<small>'+h(w.count?w.done+" of "+w.count+" sub-projects complete":p.status==="COMPLETED"?"Marked complete":"No sub-projects yet")+'</small></div>';
  const earlier=e&&e.earlier>0?'<span><small>'+h(p.version>=6?"Earlier paid":"Earlier allocated")+'</small><b>'+h(money(e.earlier))+'</b></span>':"";
  const registered=m.ledger?'<span><small>Register paid</small><b>'+h(money(m.ledger.paid))+'</b></span><span><small>Register planned</small><b>'+h(money(m.ledger.planned))+'</b></span>':"";
  const action=(name,label,klass="")=>'<button type="button" class="portfolio-action '+klass+'" data-action="'+name+'" data-id="'+h(x.id)+'">'+h(label)+'</button>';
  return '<article class="portfolio-card" data-target-id="'+h(x.id)+'"><div class="portfolio-card-head"><div><small>'+h((x.category||"Family goal")+" · "+memberName(x.ownerId))+'</small><h3>'+h(x.title)+'</h3></div><span class="target-chip target-tone-'+statusTone+'">'+h(status)+'</span></div>'+
    '<div class="portfolio-due"><span>'+h(x.dueDate?"Due "+formatEnglishDate(x.dueDate):"No deadline")+'</span><span class="target-chip target-tone-'+due.tone+'">'+h(due.label)+'</span>'+(late?'<span class="target-chip target-tone-red">Work overdue</span>':"")+'</div>'+
    '<div class="portfolio-metrics'+(m.saving?' portfolio-savings':'')+'"><div class="portfolio-metric portfolio-funding"><div class="portfolio-metric-head"><small>Recorded funding</small><strong>'+h(f.percent+"%")+'</strong></div><b class="portfolio-amount">'+h(money(f.saved))+'</b><small>of '+h(money(f.target))+'</small>'+bar("Recorded funding",f.bar,"portfolio-funding-track")+'<small class="portfolio-funding-note">'+h(f.surplus?money(f.surplus)+" surplus":f.funded?"Funding reached":money(f.remaining)+" needed")+'</small></div>'+work+'</div>'+
    (earlier||registered?'<div class="portfolio-spend">'+earlier+registered+'</div>':"")+
    (m.linkedUnavailable?'<small class="portfolio-no-ledger">Linked register unavailable</small>':"")+
    '<div class="portfolio-actions">'+action(m.saving?"open-target-card":"project-review",m.saving?"Open card":"Project details","portfolio-primary")+
      (edit?action("edit-target","Edit"):"")+(edit&&targetSubprojectsSupported()?action("correct-target-amount","Edit amount"):"")+
      (!m.saving?action("open-target-card","Full card"):"")+'</div></article>';
}
function renderTargets(){
  if(!state.data||!hasModuleAccess("TARGETS")){clearTargetPortfolio(true);return;}
  const items=state.data.targets||[],today=todayIso(),totals=targetSummaryTotals(items);
  const entries=items.map(function(item){const funding=targetFunding(item),plan=targetPlanFor(item),done=plan.phases.filter(function(p){return p.status==="COMPLETED";}).length;return {item,funding,plan,done,due:targetDueInfo(item.dueDate,today,plan.status==="COMPLETED")};});
  const completed=entries.filter(function(e){return e.plan.status==="COMPLETED";}).length;
  $("targetSummary").innerHTML=items.length?[
    ["Total goal",money(totals.target),"purple"],["Recorded",money(totals.saved),"teal"],["Still needed",money(totals.remaining),"amber"],["Completed",completed+" / "+items.length,"green"]
  ].map(function(x){return '<div class="target-stat target-stat-'+x[2]+'"><small>'+h(x[0])+'</small><strong>'+h(x[1])+'</strong></div>';}).join(""):"";
  $("targetSyncNote").textContent=targetPlansSynced()?"Funding and completion plans are shared with your family.":"Savings are shared. Completion plans are stored on this device until the backend upgrade is installed.";
  const query=normalize($("targetSearch").value),filter=$("targetStatusFilter").value,sort=$("targetSort").value,workFilter=$("targetWorkFilter").value;
  const visible=entries.filter(function(e){const x=e.item;return (!query||normalize([x.title,x.category,memberName(x.ownerId),x.notes].join(" ")).includes(query))&&(!filter||(filter==="funding"&&!e.funding.funded)||(filter==="funded"&&e.funding.funded)||(filter==="planned"&&e.plan.status==="PLANNED")||(filter==="progress"&&e.plan.status==="IN_PROGRESS")||(filter==="completed"&&e.plan.status==="COMPLETED")||(filter==="overdue"&&(e.due.days!==null&&e.due.days<0&&e.plan.status!=="COMPLETED"||e.plan.phases.some(p=>phaseIsOverdue(p,today)))));});
  visible.sort(function(a,b){if(sort==="newest")return String(b.item.createdAt||"").localeCompare(String(a.item.createdAt||""));if(sort==="remaining")return b.funding.remaining-a.funding.remaining;return String(a.item.dueDate||"9999").localeCompare(String(b.item.dueDate||"9999"));});
  const compact=state.targetViewMode!=="cards";
  $("targetViewCount").textContent=visible.length+" of "+items.length+" targets";
  all("[data-target-mode]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.targetMode===(compact?"portfolio":"cards"))));
  $("targetWorkFilterLabel").classList.toggle("hidden",compact);
  $("targetGrid").classList.toggle("target-portfolio-grid",compact);
  $("targetGrid").innerHTML=compact?visible.map(e=>renderTargetPortfolioCard(e,today)).join(""):visible.map(function(e){
    const x=e.item,f=e.funding,p=e.plan,phaseMetrics=targetPhaseMetrics(p,x.targetAmount),phaseCount=phaseMetrics.count,phasePct=phaseMetrics.progress;
    const spent=allocatedSpend(p.phases),project=linkedProjectFor(p); const financialLabel=f.surplus>0?"Overfunded":f.funded?"Funded":f.saved>0?"Funding":"Not funded";
    const phaseRows=p.phases.map(function(phase,i){
      if(!phaseMatchesWorkFilter(phase,workFilter,today))return "";
      const tone=phase.status==="COMPLETED"?"green":phase.status==="IN_PROGRESS"?"teal":"purple",spent=phaseSpend(phase.details),phaseId=phase.projectPhaseId||"",ledger=project&&phaseId&&majorPlanPhaseById(phaseId)?projectRegisterTotals(project.id,phaseId):null,dates=[phase.startDate,phase.dueDate].filter(Boolean).map(formatDate).join(" → ");
      return '<tr class="phase-read-'+tone+'"><td class="phase-read-name">'+(mayDelete(x)?'<button type="button" class="phase-name-edit" data-action="edit-target-phase" data-id="'+h(x.id)+'" data-phase-index="'+i+'">'+h(phase.title)+' <span aria-hidden="true">✎</span></button>':'<strong>'+h(phase.title)+'</strong>')+(dates?'<small>'+h(dates)+'</small>':"")+(spent.notes?'<small class="phase-read-notes">'+h(spent.notes)+'</small>':"")+subprojectTasksRead(phase)+(ledger&&activeQuickExpenseProject(project.id)&&majorPlanPhaseById(phaseId).active!==false?'<button type="button" class="phase-quick-paid" data-action="goal-project-paid" data-id="'+h(project.id)+'" data-phase="'+h(phaseId)+'">＋ Expense</button>':"")+'</td><td><span class="phase-read-status">'+h(targetPlanLabel(phase.status))+'</span><small>'+phase.progress+'%</small><div class="phase-mini-progress"><i style="width:'+phase.progress+'%"></i></div>'+(phase.completedAt&&phase.status==="COMPLETED"?'<small class="phase-completed-date">Done '+h(formatDate(phase.completedAt))+'</small>':"")+(phaseIsOverdue(phase,today)?'<small class="phase-late">Overdue</small>':"")+(mayDelete(x)&&targetSubprojectsSupported()?'<button type="button" class="phase-status-update" data-action="quick-phase-progress" data-id="'+h(x.id)+'" data-phase-index="'+i+'" data-quick-start="'+(phase.status==="PLANNED")+'">'+(phase.status==="PLANNED"?"Start":phase.status==="COMPLETED"?"Update":"Update")+'</button>':"")+'</td><td class="phase-read-money"><strong>'+h(money(phase.budget))+'</strong><small>'+(project?(ledger?h(money(ledger.paid))+' paid<br>'+h(money(ledger.planned))+' planned'+(spent.amount?'<br>'+h(money(spent.amount))+' earlier spent':''):'Map expense phase'+(spent.amount?'<br>'+h(money(spent.amount))+' earlier spent':'')):h(money(spent.amount))+(p.projectId?' earlier allocation':' spent'))+'</small>'+phaseBudgetNote(phase,project?ledger&&!spent.amount?ledger.paid:null:p.projectId?null:spent.amount,ledger?ledger.planned:0)+'</td></tr>';
    }).join("");
    const edit=mayDelete(x),localPlan=(!targetPlansSynced()||!x.planJson)&&!!localTargetPlan(x);
    return '<article class="target-card target-planner-card" data-target-id="'+h(x.id)+'"><div class="target-card-heading"><div class="target-card-category"><span class="target-category-icon">'+h(({Home:"⌂",Travel:"✈",Savings:"₹",Education:"▤",Health:"✚",Purchase:"◇",Celebration:"✦"})[x.category]||"◎")+'</span><span>'+h(x.category||"Family goal")+' · '+h(memberName(x.ownerId))+'</span></div><span class="target-chip target-tone-'+e.due.tone+'">'+h(e.due.label)+'</span></div><h3>'+h(x.title)+'</h3><div class="target-due-date">'+(x.dueDate?'Due '+h(formatDate(x.dueDate)):"No date set")+'</div>'+
      (x.category!=="Savings"?'<button type="button" class="project-review-launch" data-action="project-review" data-id="'+h(x.id)+'"><span>▤</span><strong>Project details</strong><b aria-hidden="true">›</b></button>':"")+
      '<div class="target-funding-block"><div class="target-section-label"><strong>Funding</strong><span class="target-chip target-tone-'+(f.funded?"green":"purple")+'">'+h(financialLabel)+' · '+f.percent+'%</span></div><div class="target-funding-values"><div><small>Contributed / recorded</small><strong>'+h(money(f.saved))+'</strong>'+(edit&&targetSubprojectsSupported()?'<button type="button" class="target-amount-edit" data-action="correct-target-amount" data-id="'+h(x.id)+'">✎ Edit amount</button>':"")+'</div><div><small>Target</small><strong>'+h(money(f.target))+'</strong></div></div><div class="target-progress-track" role="progressbar" aria-label="Funding" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+f.bar+'"><div class="target-progress-fill '+(f.funded?"funded":"")+'" style="width:'+f.bar+'%"></div></div><div class="target-funding-balance '+(f.surplus?"positive":"")+'">'+h(f.surplus?money(f.surplus)+" surplus":f.funded?"Funding goal reached":money(f.remaining)+" still needed")+'</div></div>'+
      (targetAllocationSupported()&&x.category!=="Savings"?projectSpendingOverview(x,p):spent&&!p.projectId?'<div class="spent-box"><strong>Spent '+h(money(spent))+' · '+(f.target?Number((100*spent/f.target).toFixed(2)):0)+'% of budget</strong><br>Unspent funds '+h(money(f.saved-spent))+' · '+(spent>f.target?'Over budget ':'Budget left ')+h(money(Math.abs(f.target-spent)))+'</div>':"")+
      '<div class="target-completion-block"><div class="target-section-label"><strong>Sub-projects &amp; completion</strong><span class="target-chip target-tone-'+(p.status==="COMPLETED"?"green":p.status==="IN_PROGRESS"?"teal":"neutral")+'">'+h(targetPlanLabel(p.status))+'</span></div>'+(phaseCount?'<div class="target-progress-track target-phase-track" role="progressbar" aria-label="Completed phases" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+phasePct+'"><div class="target-progress-fill" style="width:'+phasePct+'%"></div></div><details class="target-phase-details" open><summary>'+e.done+' of '+phaseCount+(targetSubprojectsSupported()?' sub-projects complete · ':' phases complete · ')+phasePct+'% work</summary>'+targetWorkOverview(x,p,today)+'<div class="phase-read-wrap"><table class="phase-read-table"><thead><tr><th>Sub-project</th><th>Status</th><th>Budget / paid</th></tr></thead><tbody>'+(phaseRows||'<tr><td colspan="3">No sub-projects match this work filter.</td></tr>')+'</tbody></table></div>'+targetProgressHistory(p)+'</details>':'<small class="target-no-phases">No sub-projects added'+(edit?" · Add one to start planning.":".")+'</small>')+(edit&&targetSubprojectsSupported()?'<div class="subproject-action-bar"><button type="button" class="primary-button" data-action="add-target-subproject" data-id="'+h(x.id)+'">＋ Sub-project</button><button type="button" class="secondary-button" data-action="plan-target" data-id="'+h(x.id)+'">▤ Manage plan</button></div>':"")+(phaseCount&&phaseMetrics.budget>0?'<small class="target-plan-budget">Phase budget '+h(money(phaseMetrics.budget))+' · '+h(phaseMetrics.overallocated?money(phaseMetrics.overallocated)+" over target":money(phaseMetrics.unallocated)+" unallocated")+'</small>':"")+(localPlan?'<small class="target-device-label">Device-only plan</small>':"")+'</div>'+
      goalProjectPanel(x,p)+(edit&&targetDetailedPlansSynced()&&!p.projectId&&!targetAllocationSupported()?'<button class="secondary-button work-log" data-action="record-work" data-id="'+h(x.id)+'">Record spending &amp; work done</button>':"")+
      (x.notes?'<details class="target-notes"><summary>Notes</summary><p>'+h(x.notes)+'</p></details>':"")+'<div class="target-planner-actions"><button class="primary-button" data-action="contribute" data-id="'+h(x.id)+'">＋ Savings</button>'+(edit?'<button class="secondary-button target-edit-button" data-action="edit-target" data-id="'+h(x.id)+'">✎ Edit</button>'+(!targetSubprojectsSupported()?'<button class="secondary-button target-phases-button" data-action="plan-target" data-id="'+h(x.id)+'">▤ Work plan</button>':"")+'<details class="target-more"><summary aria-label="More target actions">⋯</summary><button class="danger-button" data-action="delete-target" data-id="'+h(x.id)+'">Delete target</button></details>':"")+'</div></article>';
  }).join("");
  $("targetEmpty").classList.toggle("hidden",visible.length>0);
  $("targetEmpty").querySelector("h3").textContent=items.length?"No matching targets":"No targets yet";
  $("targetEmpty").querySelector("p").textContent=items.length?"Try changing the filters or search.":"Create the first savings, purchase or family goal.";
}
function targetCreatePlansSynced(){return !!(state.data&&Number(state.data.targetPlanningVersion)>=3);}
function targetDetailedPlansSynced(){return !!(state.data&&Number(state.data.targetPlanningVersion)>=2);}
function targetEditorPhases(){
  return all(".target-phase-editor-row",$("targetMilestoneEditor")).map(function(row){return {phaseKey:row.dataset.phaseKey||"",title:row.querySelector(".target-phase-name").value.trim(),startDate:row.querySelector(".target-phase-start").value,dueDate:row.querySelector(".target-phase-date").value,budget:row.querySelector(".target-phase-budget").value,progress:row.querySelector(".target-phase-progress").value,status:row.querySelector(".target-phase-state").value,details:phaseSpendText(row.querySelector(".phase-spent").value,row.querySelector(".target-phase-description").value),projectPhaseId:row.querySelector(".target-project-phase")?row.querySelector(".target-project-phase").value:row.dataset.projectPhaseId||"",tasks:all(".subproject-task-row",row).map(t=>({title:t.querySelector(".subproject-task-title").value.trim(),status:t.querySelector(".subproject-task-status").value,dueDate:t.querySelector(".subproject-task-date").value}))};});
}
function subprojectTasksRead(phase){
  const tasks=phase.tasks||[];if(!tasks.length)return "";
  const done=tasks.filter(t=>t.status==="COMPLETED").length;
  return '<details class="subproject-task-read"><summary>'+done+'/'+tasks.length+' work items</summary><ul>'+tasks.map(t=>'<li><span class="subtask-'+h(t.status.toLowerCase())+'">'+(t.status==="COMPLETED"?"✓":t.status==="IN_PROGRESS"?"◐":"○")+'</span> '+h(t.title)+(t.dueDate?'<small>'+h(formatDate(t.dueDate))+'</small>':"")+'</li>').join("")+'</ul></details>';
}
function targetTaskRow(t){
  return '<div class="subproject-task-row"><input class="subproject-task-title" aria-label="Work item name" maxlength="100" value="'+h(t.title||"")+'" placeholder="Work item"><select class="subproject-task-status" aria-label="Work item status">'+["PLANNED","IN_PROGRESS","COMPLETED"].map(k=>'<option value="'+k+'"'+(t.status===k?" selected":"")+'>'+h(targetPlanLabel(k))+'</option>').join("")+'</select><input class="subproject-task-date" aria-label="Work item due date" type="date" value="'+h(t.dueDate||"")+'"><button type="button" data-task-remove aria-label="Remove work item">×</button></div>';
}
function targetTaskEditor(p){
  const tasks=p.tasks||[];
  return '<details class="subproject-task-editor"><summary>Work items <b class="subproject-task-count">'+tasks.length+'</b></summary><div class="subproject-task-list">'+tasks.map(targetTaskRow).join("")+'</div><button type="button" class="secondary-button" data-task-add '+(tasks.length>=12?'disabled':'')+'>＋ Work item</button></details>';
}
function targetPhaseEditorSummary(row){
  row.dataset.status=row.querySelector(".target-phase-state").value;
  const count=row.querySelector(".subproject-task-count");if(count){const n=all(".subproject-task-row",row).length;count.textContent=n;row.querySelector("[data-task-add]").disabled=n>=12;}
  const amount=row.querySelector(".phase-ledger-paid"),id=$("targetProjectSelect").value,phaseId=row.querySelector(".target-project-phase")?.value||"";
  if(amount&&id&&hasModuleAccess("EXPENSES")){const totals=phaseId?projectRegisterTotals(id,phaseId):null;amount.textContent=totals?money(totals.paid)+" paid · "+money(totals.planned)+" planned":"Map expense phase";}
}
function setTargetPhaseFilter(filter){
  $("targetPhaseFilters").dataset.filter=filter;
  applyTargetPhaseFilter();
}
function applyTargetPhaseFilter(){
  const filter=$("targetPhaseFilters").dataset.filter||"",rows=all(".target-phase-editor-row",$("targetMilestoneEditor"));
  rows.forEach(row=>row.classList.toggle("hidden",!!filter&&row.dataset.status!==filter));
  $("targetPhaseFilterEmpty").classList.toggle("hidden",!rows.length||rows.some(row=>!row.classList.contains("hidden")));
  all("[data-phase-filter]",$("targetPhaseFilters")).forEach(button=>{
    button.setAttribute("aria-pressed",String(button.dataset.phaseFilter===filter));
    button.querySelector("b").textContent=rows.filter(row=>!button.dataset.phaseFilter||row.dataset.status===button.dataset.phaseFilter).length;
  });
}
function updateTargetPhaseEditorSummary(){
  const rows=all(".target-phase-editor-row",$("targetMilestoneEditor")),phases=targetEditorPhases();
  rows.forEach(targetPhaseEditorSummary);
  all("[data-phase-filter]",$("targetPhaseFilters")).forEach(button=>{button.querySelector("b").textContent=rows.filter(row=>!button.dataset.phaseFilter||row.dataset.status===button.dataset.phaseFilter).length;});
  $("targetPhaseFilters").classList.toggle("hidden",!rows.length);
  $("targetPhaseTableHint").classList.toggle("hidden",!rows.length);
  if(targetMonitoringSupported()){$("targetPlanStatus").disabled=phases.length>0;if(phases.length)$("targetPlanStatus").value=overallPhaseStatus(phases,$("targetPlanStatus").value);}else $("targetPlanStatus").disabled=false;
  const plan={status:$("targetPlanStatus").value,phases:phases.map(function(p){return Object.assign({},p,{budget:Number(p.budget)||0,progress:Number(p.progress)||0});})};
  const m=targetPhaseMetrics(plan,$("targetAmount").value);
  $("targetPhaseCount").textContent=m.count;
  $("targetPhaseEmpty").classList.toggle("hidden",m.count>0);
  $("targetPhaseBudgetSummary").innerHTML='<div><small>Phase budgets</small><strong>'+h(money(m.budget))+'</strong></div><div><small>'+(m.overallocated?"Over target":"Unallocated")+'</small><strong class="'+(m.overallocated?"target-overallocated":"")+'">'+h(money(m.overallocated||m.unallocated))+'</strong></div><div><small>Work progress</small><strong>'+m.progress+'%</strong></div>';
  const item=state.data.targets.find(x=>x.id===$("targetEditId").value);
  const left=Number(item&&item.currentAmount||0)-allocatedSpend(phases);
  $("targetAutoMapField").classList.toggle("hidden",!targetSubprojectsSupported()||!isAdmin()||!hasModuleAccess("EXPENSES")||!$("targetEditId").value||!$("targetProjectSelect").value||!phases.some(p=>!p.projectPhaseId));
  $("targetSpendHint").textContent=targetAllocationSupported()&&item?money(historicalAmount(targetPlanFor(item))-allocatedSpend(phases))+" confirmed earlier spending left to assign. To confirm more, use Allocate earlier spending on the project card.":$("targetProjectSelect").value?"Earlier recorded amount left to allocate: "+money(left)+". Linked payments are separate; do not enter them twice.":!$("targetEditId").value?"Add contributions after creating the target to record spending.":left<-.004?"Over contributions by "+money(-left):money(left)+" left to assign. Split existing contributions across phases. No new expense will be posted.";
  $("targetSpendHint").style.color=left<-.004?"#aa2333":"#116455";
  $("targetTemplate").classList.toggle("hidden",m.count>0);
  $("targetAddPhase").disabled=m.count>=24;
}
function renderTargetPhaseEditor(phases,openIndex){
  const advanced=targetDetailedPlansSynced()||!targetPlansSynced(),disabled=advanced?"":" disabled",spendDisabled=advanced&&$("targetEditId").value?"":" disabled",projectId=$("targetProjectSelect").value,linkVisible=!!projectId&&hasModuleAccess("EXPENSES");
  const rows=phases.map(function(p,i){
    const progress=p.progress===undefined?(p.status==="COMPLETED"?100:0):p.progress;
    const n=i+1,aria=label=>' aria-label="Phase '+n+' '+label+'"';
    return '<tr class="target-phase-editor-row" data-phase-key="'+h(p.phaseKey||"")+'" data-project-phase-id="'+h(p.projectPhaseId||"")+'" data-status="'+h(p.status||"PLANNED")+'">'+
      '<td class="phase-name-cell"><input class="target-phase-name" maxlength="80" value="'+h(p.title||"")+'" placeholder="Work name"'+aria("name")+'></td>'+
      '<td><select class="target-phase-state"'+aria("status")+'>'+["PLANNED","IN_PROGRESS","COMPLETED"].map(function(status){return '<option value="'+status+'" '+(p.status===status?"selected":"")+'>'+h(status==="PLANNED"?"Planned":targetPlanLabel(status))+'</option>';}).join("")+'</select></td>'+
      '<td><input class="target-phase-progress" type="number" min="0" max="100" step="1" inputmode="numeric" value="'+h(progress)+'"'+aria("progress percent")+disabled+'></td>'+
      '<td><input class="target-phase-budget" type="number" min="0" max="100000000000" step="0.01" inputmode="decimal" value="'+h(p.budget||"")+'" placeholder="0.00"'+aria("budget")+disabled+'></td>'+
      '<td>'+(projectId?'<small class="phase-ledger-paid">'+(linkVisible?"Map expense phase":"Restricted")+'</small><input class="phase-spent" type="number" min="0" step="0.01" inputmode="decimal" placeholder="Earlier spent ₹" value="'+h(phaseSpend(p.details).amount||"")+'"'+aria("earlier spent")+spendDisabled+'>':'<input class="phase-spent" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" value="'+h(phaseSpend(p.details).amount||"")+'"'+aria("already spent")+spendDisabled+'>')+'</td>'+
      '<td><input class="target-phase-start" type="date" value="'+h(p.startDate||"")+'"'+aria("start date")+disabled+'></td><td><input class="target-phase-date" type="date" value="'+h(p.dueDate||"")+'"'+aria("due date")+'></td>'+
      '<td><textarea class="target-phase-description" rows="2" maxlength="300" placeholder="Work done / next action"'+aria("notes")+disabled+'>'+h(phaseSpend(p.details).notes)+'</textarea>'+(targetSubprojectsSupported()?targetTaskEditor(p):"")+'</td>'+
      (linkVisible?'<td><select class="target-project-phase"'+aria("expense phase")+'>'+majorPlanPhaseOptions(projectId,p.projectPhaseId||"",true).replace("No phase",targetSubprojectsSupported()&&isAdmin()?"Create / map on save":"No linked sub-project")+'</select></td>':"")+
      '<td><div class="phase-row-actions"><button type="button" data-phase-move="-1" data-phase-index="'+i+'" aria-label="Move phase up" '+(i===0?"disabled":"")+'>↑</button><button type="button" data-phase-move="1" data-phase-index="'+i+'" aria-label="Move phase down" '+(i===phases.length-1?"disabled":"")+'>↓</button><button type="button" data-phase-remove="'+i+'" aria-label="Remove phase">×</button></div></td></tr>';
  }).join("");
  $("targetMilestoneEditor").innerHTML=rows?'<table class="phase-edit-table" aria-label="Project work plan"><thead><tr><th>Sub-project</th><th>Status</th><th>%</th><th>Budget ₹</th><th>Spent ₹</th><th>Start</th><th>Due</th><th>Work done / next action</th>'+(linkVisible?'<th>Expense phase</th>':"")+'<th>Order</th></tr></thead><tbody>'+rows+'</tbody></table>':"";
  all(".target-phase-editor-row",$("targetMilestoneEditor")).forEach(row=>{const labels=["Sub-project","Status","Work %","Budget ₹",projectId?"Earlier spent ₹ / linked ledger":"Earlier spent ₹","Start","Due","Notes & work items",...(linkVisible?["Expense sub-project"]:[]),"Order"];Array.from(row.cells).forEach((cell,i)=>cell.dataset.label=labels[i]||"");});
  updateTargetPhaseEditorSummary();applyTargetPhaseFilter();
}
function targetPhaseTemplate(category){
  const templates={Home:["Planning & budget","Materials & procurement","Construction / installation","Finishing & inspection","Final handover"],Travel:["Research & budget","Bookings & itinerary","Travel preparation","Trip completion"],Purchase:["Research & quote","Funds & order","Delivery & final check"]};
  return (templates[category]||["Planning & budget","Execution","Final review & completion"]).map(function(title){return {title,startDate:"",dueDate:"",budget:0,progress:0,status:"PLANNED",details:""};});
}
function jumpTargetEditor(section){
  const phases=section==="phases";
  $("targetFinancialFields").classList.toggle("hidden",phases||($("targetEditId").value&&!targetPlansSynced()));
  $("targetPlanEditor").classList.toggle("hidden",!phases);
  $("targetJumpGoal").setAttribute("aria-pressed",String(!phases));
  $("targetJumpPhases").setAttribute("aria-pressed",String(phases));
  $("targetEditorJumps").scrollIntoView({block:"start"});
}
function resetTargetEditor(){
  $("targetEditId").value="";$("targetEditId").dataset.updatedAt="";$("targetCreateMissingPhases").checked=true;$("targetDialogTitle").textContent="New target";$("targetSaveButton").textContent=targetCreatePlansSynced()?"Save target & plan":"Create target";$("targetEditorNote").classList.add("hidden");$("targetEditorJumps").classList.toggle("hidden",!targetCreatePlansSynced());$("targetPlanStatus").value="PLANNED";setTargetPhaseFilter("");fillTargetProjectSelect("");renderTargetPhaseEditor([]);jumpTargetEditor("goal");
  ["targetTitle","targetAmount","targetDueDate","targetCategory","targetOwner","targetNotes"].forEach(function(id){$(id).disabled=false;});
}
function editTarget(id,openPhases,phaseIndex){
  const item=state.data.targets.find(function(x){return x.id===id;});if(!item||!hasModuleAccess("TARGETS")||!mayDelete(item))return;
  prepareNewDialog("targetDialog");
  const synced=targetPlansSynced(),plan=targetPlanFor(item),draft=!item.planJson&&!!localTargetPlan(item);
  $("targetEditId").value=id;$("targetEditId").dataset.updatedAt=String(item.updatedAt||"");$("targetDialogTitle").textContent=synced?"Edit target & plan":"Edit completion plan";$("targetSaveButton").textContent=synced?"Save target & plan":"Save on this device";
  $("targetTitle").value=item.title||"";$("targetAmount").value=item.targetAmount;$("targetDueDate").value=item.dueDate||"";$("targetNotes").value=item.notes||"";
  if(!all("option",$("targetCategory")).some(function(o){return o.value===item.category;})){$("targetCategory").add(new Option(item.category||"Other",item.category||"Other"));}$("targetCategory").value=item.category||"Other";
  fillMemberSelect($("targetOwner"),item.ownerId||"ALL",true);if(!$("targetOwner").value&&item.ownerId){$("targetOwner").add(new Option(memberName(item.ownerId),item.ownerId));$("targetOwner").value=item.ownerId;}
  $("targetEditorNote").textContent=synced?money(item.currentAmount)+" recorded · use Allocate earlier spending to describe what was paid, or Edit amount to correct the recorded total."+(draft?" Save to sync your device-only plan.":"")+(!targetDetailedPlansSynced()?" Advanced phase details require the newer backend.":""):item.title+" · "+money(item.currentAmount)+" saved. Goal amount is read-only pending backend upgrade. Phase changes stay on this device.";
  $("targetEditorNote").classList.remove("hidden");
  ["targetTitle","targetAmount","targetDueDate","targetCategory","targetOwner","targetNotes"].forEach(function(key){$(key).disabled=!synced;});
  $("targetEditorJumps").classList.toggle("hidden",!synced);
  $("targetFinancialFields").classList.toggle("hidden",!synced);$("targetPlanEditor").classList.remove("hidden");$("targetPlanStatus").value=plan.status;setTargetPhaseFilter("");fillTargetProjectSelect(plan.projectId||"");renderTargetPhaseEditor(plan.phases);openDialog("targetDialog");
  jumpTargetEditor(openPhases||!synced?"phases":"goal");
  if(Number.isInteger(phaseIndex))requestAnimationFrame(function(){const row=all(".target-phase-editor-row",$("targetMilestoneEditor"))[phaseIndex];if(row){row.scrollIntoView({block:"center",inline:"start"});row.querySelector(".target-phase-name").focus();}});
}
function reminderBasis(item){let value=String(item&&item.reminderBasis||item&&item.calendarSystem||"GREGORIAN").toUpperCase();if(value==="BOTH")value="GREGORIAN_SAKA";return ["GREGORIAN","SAKA","ODIA","GREGORIAN_SAKA","GREGORIAN_ODIA","SAKA_ODIA","ALL"].includes(value)?value:"GREGORIAN";}
function reminderBasisIncludes(value,calendar){value=String(value||"").toUpperCase();return value==="ALL"||value===calendar||value.split("_").includes(calendar);}
function reminderBasisLabel(value){value=String(value||"").toUpperCase();return {GREGORIAN:"English calendar",SAKA:"saved legacy calendar",ODIA:"Odia Kohinoor/Panjika",GREGORIAN_SAKA:"English + saved legacy calendar",GREGORIAN_ODIA:"English + Odia Kohinoor/Panjika",SAKA_ODIA:"saved legacy + Odia Kohinoor/Panjika",ALL:"English + Odia Kohinoor/Panjika",ORIGINAL:"Original date"}[value]||"English calendar";}
function renderDates() {
  const type=$("dateTypeFilter").value,q=normalize($("dateSearch").value);
  const items=state.data.importantDates.filter(function(x){return (!type||x.eventType===type)&&(!q||normalize([x.title,x.occasionLabel,x.eventType,x.notes,x.calendarDate,x.odiaYear,x.odiaMonth,x.odiaPaksha,x.odiaTithi].join(" ")).includes(q));});
  $("dateGrid").innerHTML=items.map(function(x){
    const basis=reminderBasis(x),occurrence=x.nextOccurrence||x.eventDate,englishParts=dayParts(occurrence);
    const tile=basis==="ODIA"?'<div class="date-tile odia-primary"><strong>'+h(x.odiaTithi||englishParts.day)+'</strong><span>ଓଡ଼ିଆ</span></div>':'<div class="date-tile"><strong>'+h(englishParts.day)+'</strong><span>'+h(englishParts.month)+'</span></div>';
    const photo=x.photoThumbData?'<div class="important-date-photo"><img src="'+h(x.photoThumbData)+'" alt="'+h(x.title)+'" loading="lazy" decoding="async"></div>':'';
    const nextRows=(x.nextOccurrences||[{date:occurrence,basis:basis}]).map(function(next){return '<span class="next-occurrence '+h(String(next.basis||"").toLowerCase())+'"><b>'+h(reminderBasisLabel(next.basis))+" reminder</b> "+h(formatDate(next.date))+(reminderBasisIncludes(next.basis,"ODIA")&&x.odiaMonth?' · '+h(formatOdiaPanjika(x,next.odiaYear||"")):'')+'</span>';}).join("");
    const panjikaOriginal=x.odiaMonth?'<span class="odia-original"><small>'+(x.odiaMonth==="AUTO"?'AUTO-DERIVED ODIA TITHI':'ODIA KOHINOOR / PANJIKA')+'</small><strong>'+h(formatOdiaPanjika(x))+'</strong></span>':'';
    const mappingButton=isAdmin()?'<button class="tiny-button odia-map-button" data-action="manage-odia-mappings" data-id="'+h(x.id)+'">Odia years</button>':'';
    const dateLinks=activitiesJournalLinkedEntriesForTarget({targetType:"IMPORTANT_DATE",targetId:x.id});
    const knowledgePreview=activitiesJournalKnowledgePreview(dateLinks);
    const guideButton='<button class="tiny-button tradition-button" data-action="open-activities-journal-target" data-source-type="IMPORTANT_DATE" data-source-id="'+h(x.id)+'">'+(dateLinks.length?'✿ Family knowledge ('+dateLinks.length+')':'＋ Add family knowledge')+'</button>';
    const editActions=x.familyPersonId?'<span class="managed-family-date">Managed in Family Tree</span>':mayDelete(x)?'<button class="tiny-button" data-action="edit-date" data-id="'+h(x.id)+'">Edit</button><button class="danger-button" data-action="delete-date" data-id="'+h(x.id)+'">×</button>':'<span class="muted">View only</span>';
    return '<article class="date-card basis-'+h(basis.toLowerCase())+'"><div class="date-visual">'+photo+tile+'</div><div class="date-card-copy"><h3>'+h(x.title)+'</h3>'+(x.occasionLabel?'<p class="occasion-label">'+h(x.occasionLabel)+'</p>':'')+'<p>'+h(x.eventType)+'</p><div class="original-calendar-pair two-calendars'+(x.odiaMonth?'':' english-only')+'"><span><small>ENGLISH ORIGINAL</small><strong>'+h(formatEnglishDate(x.eventDate))+'</strong></span>'+panjikaOriginal+'</div>'+knowledgePreview+(x.repeatYearly?'<div class="next-occurrence-list">'+nextRows+(reminderBasisIncludes(basis,"ODIA")&&!(x.odiaMappings||[]).some(function(mapping){return String(mapping.gregorianDate)>=todayIso();})?'<span class="odia-mapping-warning"><b>Odia date pending</b> Use Refresh Odia calendar now; an administrator can add a Kohinoor correction under Odia years.</span>':'')+'</div>':'')+'<p>Email: '+h(reminderText(x.remindDays))+'</p>'+(x.repeatYearly?'<span class="repeat-chip">↻ Remind by '+h(reminderBasisLabel(basis))+'</span>':'<span class="repeat-chip one-time">One-time reminder · saved date</span>')+'</div><div class="row-actions">'+guideButton+mappingButton+editActions+'</div></article>';
  }).join("");
  $("dateEmpty").classList.toggle("hidden",items.length>0);
  renderTraditionGuides();
}
function reminderText(days) { return String(days||"").split(",").map(function(d){return Number(d)===0?"same day":d+"d before";}).join(", "); }

function traditionKey(value) { return String(value||"").trim().toLowerCase().replace(/\s+/g," "); }
function traditionGuideForSource(sourceType,sourceId,sourceKey) {
  const guides=state.data&&state.data.traditionGuides||[];
  if(sourceType==="IMPORTANT_DATE")return guides.find(function(guide){return guide.sourceType===sourceType&&guide.sourceId===sourceId;})||null;
  let key=traditionKey(sourceKey);if(!key){const festival=(state.data.odiaFestivals||[]).find(function(item){return item.id===sourceId;});key=traditionKey(festival&&festival.name);}
  return guides.find(function(guide){return guide.sourceType===sourceType&&traditionKey(guide.sourceKey)===key;})||null;
}
function traditionGuideSourceLabel(guide) {
  if(guide.sourceType==="IMPORTANT_DATE"){const item=(state.data.importantDates||[]).find(function(date){return date.id===guide.sourceId;});return item?(item.occasionLabel||item.title):guide.title;}
  const festival=(state.data.odiaFestivals||[]).find(function(item){return traditionKey(item.name)===traditionKey(guide.sourceKey);});return festival?festival.name:guide.title;
}
function renderTraditionGuides() {
  const guides=state.data.traditionGuides||[];
  $("traditionGuideGrid").innerHTML=guides.map(function(guide){
    const preview=guide.instructions||guide.meaning||guide.rituals||guide.memories||guide.food||"Open the saved family guide.";
    const visual=guide.featuredPhotoThumbData?'<div class="tradition-guide-cover"><img src="'+h(guide.featuredPhotoThumbData)+'" alt="'+h(guide.title)+'" loading="lazy" decoding="async"><span>'+h(plural(Number(guide.photoCount||0),"photo"))+'</span></div>':'<div class="tradition-guide-icon">✿</div>';
    return '<article class="tradition-guide-card '+(guide.featuredPhotoThumbData?'has-cover':'')+'">'+visual+'<div><span class="tradition-source-chip">'+h(guide.sourceType==="ODIA_FESTIVAL"?"Odia festival":"Important date")+'</span><h4>'+h(guide.title)+'</h4>'+(guide.odiaName?'<p class="tradition-odia-name">'+h(guide.odiaName)+'</p>':'')+'<p>'+h(preview.slice(0,190))+(preview.length>190?'…':'')+'</p><small>Attached to '+h(traditionGuideSourceLabel(guide))+(Number(guide.photoCount||0)?' · '+h(plural(Number(guide.photoCount),"archived photo")):'')+'</small></div><button class="secondary-button" data-action="open-tradition-guide" data-guide-id="'+h(guide.id)+'">Open guide</button></article>';
  }).join("");
  $("traditionGuideEmpty").classList.toggle("hidden",guides.length>0);
}
function fillTraditionGuideSourceOptions(selectedId,selectedKey) {
  const type=$("traditionGuideSourceType").value,select=$("traditionGuideSourceId");let items=[];
  if(type==="IMPORTANT_DATE")items=(state.data.importantDates||[]).map(function(item){return{id:item.id,key:item.id,label:item.occasionLabel||item.title,date:item.eventDate};});
  else {
    const seen={};items=(state.data.odiaFestivals||[]).filter(function(item){if(!isOdiaKohinoorFestival(item))return false;const key=traditionKey(item.name);if(seen[key])return false;seen[key]=true;return true;}).map(function(item){return{id:item.id,key:traditionKey(item.name),label:odiaKohinoorFestivalName(item),date:item.eventDate};});
  }
  items.sort(function(a,b){return String(a.label).localeCompare(String(b.label));});
  select.innerHTML=items.length?items.map(function(item){return '<option value="'+h(item.id)+'" data-source-key="'+h(item.key)+'">'+h(item.label)+(item.date?' · '+h(formatEnglishDate(item.date)):'')+'</option>';}).join(""):'<option value="">No available dates</option>';
  if(selectedId&&items.some(function(item){return item.id===selectedId;}))select.value=selectedId;
  else if(selectedKey){const match=items.find(function(item){return item.key===traditionKey(selectedKey);});if(match)select.value=match.id;}
  syncTraditionGuideTitle();
}
function syncTraditionGuideTitle() { const option=$("traditionGuideSourceId").selectedOptions[0];if(option&&!$("traditionGuideId").value&&!$("traditionGuideTitle").value.trim())$("traditionGuideTitle").value=option.textContent.split(" · ")[0]; }
function setTraditionGuideReadonly(readonly) {
  ["traditionGuideSourceType","traditionGuideSourceId","traditionGuideTitle","traditionGuideOdiaName","traditionGuideMeaning","traditionGuideInstructions","traditionGuideRituals","traditionGuideFood","traditionGuideResponsibilities","traditionGuideMemories"].forEach(function(id){$(id).disabled=readonly;});
  $("saveTraditionGuide").classList.toggle("hidden",readonly);$("traditionGuideReadonlyNote").classList.toggle("hidden",!readonly);
}
function openTraditionGuideDialog(options) {
  options=options||{};const guide=options.guideId?(state.data.traditionGuides||[]).find(function(item){return item.id===options.guideId;}):traditionGuideForSource(options.sourceType,options.sourceId,options.sourceKey);
  if(!guide&&!isAdmin()&&options.sourceType)return toast("No family tradition guide has been saved for this date yet.","error");
  $("traditionGuideForm").reset();$("traditionGuideId").value=guide&&guide.id||"";state.traditionGuideId=guide&&guide.id||"";
  const sourceType=guide&&guide.sourceType||options.sourceType||"IMPORTANT_DATE";$("traditionGuideSourceType").value=sourceType;
  fillTraditionGuideSourceOptions(guide&&guide.sourceId||options.sourceId||"",guide&&guide.sourceKey||options.sourceKey||"");
  if(guide&&guide.sourceId&&![...$("traditionGuideSourceId").options].some(function(option){return option.value===guide.sourceId;})){const option=document.createElement("option");option.value=guide.sourceId;option.dataset.sourceKey=guide.sourceKey||guide.sourceId;option.textContent=guide.title+" · linked date currently hidden";$("traditionGuideSourceId").appendChild(option);$("traditionGuideSourceId").value=guide.sourceId;}
  if(guide){$("traditionGuideTitle").value=guide.title||"";$("traditionGuideOdiaName").value=guide.odiaName||"";$("traditionGuideMeaning").value=guide.meaning||"";$("traditionGuideInstructions").value=guide.instructions||"";$("traditionGuideRituals").value=guide.rituals||"";$("traditionGuideFood").value=guide.food||"";$("traditionGuideResponsibilities").value=guide.responsibilities||"";$("traditionGuideMemories").value=guide.memories||"";}
  $("traditionGuideDialogTitle").textContent=guide?(isAdmin()?"Edit family tradition guide":"Family tradition guide"):"Add family tradition guide";
  state.traditionGuidePhotos=[];state.pendingTraditionPhoto=null;$("traditionPhotoFile").value="";$("traditionPhotoCaption").value="";$("traditionPhotoDate").value="";$("traditionPhotoSource").value="";$("traditionPhotoPreview").src="";$("traditionPhotoPreview").classList.add("hidden");
  const photoSection=$("traditionPhotoSection"),folder=$("traditionPhotoFolderLink"),folderUrl=state.data.traditionGuidePhotoFolderUrl||"";photoSection.classList.toggle("hidden",!guide);$("traditionPhotoUploader").classList.toggle("hidden",!guide||!isAdmin());folder.classList.toggle("hidden",!guide||!isAdmin()||!folderUrl);if(folderUrl)folder.href=folderUrl;renderTraditionGuidePhotos();
  const readonly=!isAdmin();setTraditionGuideReadonly(readonly);$("traditionGuideSourceControls").classList.toggle("locked-source",!!guide);$("traditionGuideSourceType").disabled=readonly||!!guide;$("traditionGuideSourceId").disabled=readonly||!!guide;$("deleteTraditionGuide").classList.toggle("hidden",!isAdmin()||!guide);openDialog("traditionGuideDialog");if(guide)loadTraditionGuidePhotos(guide.id);
}
async function saveTraditionGuide(event) {
  event.preventDefault();if(!isAdmin())return;const option=$("traditionGuideSourceId").selectedOptions[0];if(!option||!option.value)return toast("Choose an important date or Odia festival.","error");
  const payload={id:$("traditionGuideId").value,sourceType:$("traditionGuideSourceType").value,sourceId:option.value,sourceKey:option.dataset.sourceKey||"",title:$("traditionGuideTitle").value.trim(),odiaName:$("traditionGuideOdiaName").value.trim(),meaning:$("traditionGuideMeaning").value.trim(),instructions:$("traditionGuideInstructions").value.trim(),rituals:$("traditionGuideRituals").value.trim(),food:$("traditionGuideFood").value.trim(),responsibilities:$("traditionGuideResponsibilities").value.trim(),memories:$("traditionGuideMemories").value.trim()};
  await mutate("saveTraditionGuide",payload,payload.id?"Family tradition guide updated.":"Family tradition guide preserved for future generations.","traditionGuideDialog","Saving family tradition…");
}
async function deleteTraditionGuide() { const id=$("traditionGuideId").value;if(!id||!isAdmin()||!window.confirm("Delete this family tradition guide?"))return;await mutate("deleteTraditionGuide",{id:id},"Family tradition guide deleted.","traditionGuideDialog","Deleting guide…"); }

function formatPhotoBytes(bytes){const value=Number(bytes||0);return value>=1048576?(value/1048576).toFixed(value>=10485760?0:1)+" MB":Math.max(1,Math.round(value/1024))+" KB";}
async function loadTraditionGuidePhotos(guideId){
  try{state.traditionGuidePhotos=await api("getTraditionGuidePhotos",{guideId:guideId});renderTraditionGuidePhotos();}
  catch(error){if(!handleSessionError(error))toast(friendlyApiError(error),"error");}
}
function renderTraditionGuidePhotos(){
  const items=state.traditionGuidePhotos||[],gallery=$("traditionPhotoGallery");
  gallery.innerHTML=items.map(function(photo){const actions=isAdmin()?'<div class="tradition-photo-actions">'+(!photo.featured?'<button type="button" class="tiny-button" data-action="feature-tradition-photo" data-id="'+h(photo.id)+'">Make cover</button>':'<span class="featured-photo-chip">★ Cover</span>')+'<button type="button" class="danger-button" data-action="delete-tradition-photo" data-id="'+h(photo.id)+'">Delete</button></div>':'';return '<article class="tradition-photo-card '+(photo.featured?'featured':'')+'"><button type="button" class="tradition-photo-image" data-action="view-tradition-photo" data-id="'+h(photo.id)+'"><img src="'+h(photo.thumbData)+'" alt="'+h(photo.caption||"Tradition photo")+'" loading="lazy" decoding="async"><span>View</span></button><div><strong>'+h(photo.caption||photo.originalName||"Family photograph")+'</strong><small>'+h([photo.photoDate?formatDate(photo.photoDate):"",formatPhotoBytes(photo.sizeBytes),photo.sourceNote||""].filter(Boolean).join(" · "))+'</small>'+actions+'</div></article>';}).join("");
  $("traditionPhotoEmpty").classList.toggle("hidden",items.length>0);
  const limit=Math.max(1,Math.min(20,Number(state.data.settings.traditionPhotoLimit||8))),button=$("uploadTraditionPhoto");button.disabled=items.length>=limit;button.textContent=items.length>=limit?"Photo limit reached":"Upload original & add photo";
}
async function previewTraditionPhoto(){const file=$("traditionPhotoFile").files[0];if(!file||!validOriginalPhotoFile(file))return;showLoading("Preparing celebration photo…");try{state.pendingTraditionPhoto=await prepareOriginalPhoto(file,1800,260);$("traditionPhotoPreview").src=state.pendingTraditionPhoto.displayData;$("traditionPhotoPreview").classList.remove("hidden");}catch(error){if(error.message!=="Invalid photo")toast(error.message||"This photo could not be prepared.","error");}finally{hideLoading();}}
async function uploadTraditionPhoto(){const guideId=$("traditionGuideId").value;if(!guideId)return toast("Save the tradition guide before adding photographs.","error");if(!state.pendingTraditionPhoto)return toast("Choose an original photograph first.","error");showLoading("Saving original celebration photo privately to Google Drive…");try{await uploadOriginalPhoto("TRADITION_GUIDE",guideId,state.pendingTraditionPhoto,{caption:$("traditionPhotoCaption").value.trim(),photoDate:$("traditionPhotoDate").value,sourceNote:$("traditionPhotoSource").value.trim()});state.pendingTraditionPhoto=null;$("traditionPhotoFile").value="";$("traditionPhotoCaption").value="";$("traditionPhotoDate").value="";$("traditionPhotoSource").value="";$("traditionPhotoPreview").classList.add("hidden");await refreshData();await loadTraditionGuidePhotos(guideId);toast("Original photo archived and thumbnail added.","success");}catch(error){if(!handleSessionError(error))toast(friendlyApiError(error),"error");}finally{hideLoading();}}
async function viewTraditionPhoto(id){const item=(state.traditionGuidePhotos||[]).find(function(photo){return photo.id===id;});if(!item)return;$("viewerTitle").textContent=item.caption||"Family tradition photograph";$("viewerMeta").textContent=[item.photoDate?formatDate(item.photoDate):"",formatPhotoBytes(item.sizeBytes),item.sourceNote||""].filter(Boolean).join(" · ");$("viewerText").textContent="Optimized viewing copy · original preserved privately in Google Drive";$("viewerImage").classList.add("hidden");$("viewerLoading").textContent="Loading photograph…";$("viewerLoading").classList.remove("hidden");openDialog("photoViewer");try{const result=await api("getOptimizedPhoto",{kind:"TRADITION_GUIDE",id:id});$("viewerImage").src=result.dataUrl;$("viewerImage").classList.remove("hidden");$("viewerLoading").classList.add("hidden");}catch(error){if(!handleSessionError(error))$("viewerLoading").textContent=friendlyApiError(error);}}
async function deleteTraditionPhoto(id){const guideId=$("traditionGuideId").value;if(!isAdmin()||!window.confirm("Delete this archived photograph? Both its original and display copy will move to Drive Trash."))return;showLoading("Removing archived photo…");try{await api("deleteTraditionGuidePhoto",{id:id});await refreshData();await loadTraditionGuidePhotos(guideId);toast("Tradition photograph removed.","success");}catch(error){if(!handleSessionError(error))toast(friendlyApiError(error),"error");}finally{hideLoading();}}
async function featureTraditionPhoto(id){const guideId=$("traditionGuideId").value;if(!isAdmin())return;showLoading("Updating guide cover…");try{await api("setTraditionGuidePhotoCover",{id:id});await refreshData();await loadTraditionGuidePhotos(guideId);toast("Guide cover photo updated.","success");}catch(error){if(!handleSessionError(error))toast(friendlyApiError(error),"error");}finally{hideLoading();}}

function renderPhotos() {
  const q=normalize($("photoSearch").value);
  const allPhotos=state.data.photos||[], limit=memoryPhotoLimit(), count=allPhotos.length;
  const items=allPhotos.filter(function(x){return !q||normalize([x.title,x.caption,memberName(x.uploadedBy)].join(" ")).includes(q);});
  const usage=$("photoUsageText"), upload=$("sharePhotoButton"), print=$("printMemories");
  usage.textContent=count+" of "+limit+" memory photos used"+(count>limit?" · remove "+(count-limit)+" to resume uploads":"");
  usage.classList.toggle("limit-reached",count>=limit);
  upload.classList.toggle("hidden",!canUploadMemories());
  upload.disabled=count>=limit;
  upload.textContent=count>=limit?"Memory limit reached":"＋ Add memory photo";
  upload.title=count>=limit?"Delete a memory or ask the administrator to increase the limit.":"Add a family memory";
  print.classList.toggle("hidden",!allPhotos.length);
  $("photoDialogLimitText").textContent=count+" of "+limit+" memory photos are currently saved.";
  $("photoGrid").innerHTML=items.map(function(x){return '<article class="photo-card"><figure data-action="view-photo" data-id="'+h(x.id)+'"><img src="'+h(x.thumbData)+'" alt="'+h(x.title)+'" loading="lazy" decoding="async">'+(mayDelete({createdBy:x.uploadedBy})?'<button class="photo-delete" type="button" data-action="delete-photo" data-id="'+h(x.id)+'" aria-label="Delete photo">×</button>':"")+'</figure><figcaption><h3>'+h(x.title)+'</h3>'+(x.caption?'<p>'+h(x.caption)+'</p>':"")+'<div class="photo-meta"><span>'+h(formatDate(x.takenDate||x.createdAt))+'</span><span>by '+h(memberName(x.uploadedBy))+'</span></div></figcaption></article>';}).join("");
  $("photoEmpty").classList.toggle("hidden",items.length>0);
}

function openMemoryPrintView() {
  const query=normalize($("photoSearch").value);
  const items=(state.data.photos||[]).filter(function(x){return !query||normalize([x.title,x.caption,memberName(x.uploadedBy)].join(" ")).includes(query);});
  if (!items.length) return toast("No family memories are available to print.","error");
  const configuredPages=memoryPrintPages(), pageCount=Math.min(configuredPages,items.length), perPage=Math.ceil(items.length/pageCount);
  const familyName=(state.data.settings&&state.data.settings.familyName)||"Our Family Hub";
  const pages=[];
  for(let pageIndex=0;pageIndex<pageCount;pageIndex++){
    const pageItems=items.slice(pageIndex*perPage,(pageIndex+1)*perPage);
    if(!pageItems.length)continue;
    const columns=pageItems.length<=4?2:(pageItems.length<=9?3:4), rows=Math.ceil(pageItems.length/columns);
    const cards=pageItems.map(function(item){return '<article class="memory-card"><img src="'+h(item.thumbData)+'" alt="'+h(item.title)+'"><div><h2>'+h(item.title)+'</h2><p>'+h(item.caption||"")+'</p><small>'+h(formatDate(item.takenDate||item.createdAt))+' · '+h(memberName(item.uploadedBy))+'</small></div></article>';}).join("");
    pages.push('<section class="memory-print-page" style="--memory-columns:'+columns+';--memory-rows:'+rows+'"><header><span>FAMILY MEMORIES</span><h1>'+h(familyName)+'</h1><p>Selected moments worth remembering</p></header><div class="memory-print-grid">'+cards+'</div><footer><span>'+h(plural(items.length,"memory","memories"))+'</span><span>Page '+(pageIndex+1)+' of '+pageCount+'</span></footer></section>');
  }
  const reportWindow=window.open("","familyMemoryAlbum","width=980,height=850");
  if(!reportWindow)return toast("Allow pop-ups for this page to view or print family memories.","error");
  reportWindow.document.open();
  reportWindow.document.write("<!doctype html><html><head><meta charset='utf-8'><title>"+h(familyName)+" · Family Memories</title><style>"+
    "@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{margin:0;padding:62px 18px 24px;color:#25243b;background:#eceaf4;font:12px Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}.screen-actions{position:fixed;left:0;right:0;top:0;z-index:5;display:flex;justify-content:center;gap:10px;padding:12px;background:#2d2748}.screen-actions button{border:0;border-radius:9px;padding:10px 16px;font-weight:800;cursor:pointer}.print{color:white;background:#7258d5}.close{color:#35314e;background:white}.memory-print-page{width:190mm;height:277mm;margin:0 auto 20px;padding:9mm;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:5mm;background:#fff;border-radius:8px;box-shadow:0 8px 30px rgba(31,27,58,.14);page-break-after:always;break-after:page;overflow:hidden}.memory-print-page:last-child{page-break-after:auto;break-after:auto}.memory-print-page header{padding:5mm;border-radius:6mm;color:white;background:linear-gradient(125deg,#5d45b8,#7c62d9 58%,#51aeb5)}header span{font-size:9px;font-weight:800;letter-spacing:2px}header h1{margin:3px 0 1px;font-size:22px}header p{margin:0;color:rgba(255,255,255,.82)}.memory-print-grid{min-height:0;display:grid;grid-template-columns:repeat(var(--memory-columns),minmax(0,1fr));grid-template-rows:repeat(var(--memory-rows),minmax(0,1fr));gap:4mm}.memory-card{min-height:0;display:grid;grid-template-rows:minmax(0,1fr) auto;border:1px solid #dedbea;border-radius:4mm;overflow:hidden;background:#faf9fe}.memory-card img{width:100%;height:100%;min-height:0;display:block;object-fit:cover}.memory-card div{padding:3mm}.memory-card h2{margin:0 0 1mm;font-size:12px}.memory-card p{margin:0 0 1mm;min-height:12px;color:#626277;font-size:9px;line-height:1.3}.memory-card small{color:#8b899c;font-size:8px}.memory-print-page footer{display:flex;justify-content:space-between;color:#807e91;font-size:9px}@media print{body{padding:0;background:white}.screen-actions{display:none}.memory-print-page{margin:0;width:190mm;height:277mm;border-radius:0;box-shadow:none}}"+
    "</style></head><body><div class='screen-actions'><button class='close' type='button' onclick='window.close()'>Close view</button><button class='print' type='button' onclick='window.print()'>Print "+pageCount+" page"+(pageCount===1?"":"s")+"</button></div>"+pages.join("")+"</body></html>");
  reportWindow.document.close();
}
async function viewPhoto(id) { const item=state.data.photos.find(function(x){return x.id===id;}); if(!item)return; $("viewerTitle").textContent=item.title; $("viewerMeta").textContent=formatDate(item.takenDate||item.createdAt)+" · by "+memberName(item.uploadedBy); $("viewerText").textContent=item.caption||""; $("viewerImage").classList.add("hidden"); $("viewerLoading").classList.remove("hidden"); openDialog("photoViewer"); try{const result=await api("getPhoto",{id:id}); $("viewerImage").src=result.dataUrl; $("viewerImage").classList.remove("hidden"); $("viewerLoading").classList.add("hidden");}catch(error){if(!handleSessionError(error))$("viewerLoading").textContent=error.message;} }

function renderExperiences() { const year=$("experienceYear").value,q=normalize($("experienceSearch").value); const items=state.data.experiences.filter(function(x){return (!year||String(x.experienceDate).slice(0,4)===year)&&(!q||normalize([x.title,x.place,x.story,x.tags,memberName(x.createdBy)].join(" ")).includes(q));}); $("experienceGrid").innerHTML=items.map(function(x){const tags=String(x.tags||"").split(",").map(function(t){return t.trim();}).filter(Boolean),actions=mayDelete(x)?'<button class="tiny-button" data-action="edit-experience" data-id="'+h(x.id)+'">Edit</button><button class="danger-button" data-action="delete-experience" data-id="'+h(x.id)+'">×</button>':'<span class="muted">View only</span>';return '<article class="experience-card"><div class="experience-meta"><span>'+h(formatDate(x.experienceDate))+'</span>'+(x.place?'<span>⌖ '+h(x.place)+'</span>':"")+'</div><h3>'+h(x.title)+'</h3><p class="story">'+h(x.story)+'</p><div class="tag-list">'+tags.map(function(t){return '<span class="tag">'+h(t)+'</span>';}).join("")+'</div><div class="experience-footer"><span class="writer">Written by '+h(memberName(x.createdBy))+'</span><div class="row-actions">'+actions+'</div></div></article>';}).join(""); $("experienceEmpty").classList.toggle("hidden",items.length>0); }
function renderDiary() { const month=$("diaryMonth").value,writer=$("diaryWriterFilter").value,q=normalize($("diarySearch").value); const items=state.data.diary.filter(function(x){return (!month||String(x.diaryDate).slice(0,7)===month)&&(!writer||x.createdBy===writer)&&(!q||normalize([x.title,x.body,x.mood,x.tags,memberName(x.createdBy)].join(" ")).includes(q));}); $("diaryTimeline").innerHTML=items.map(function(x){const p=dayParts(x.diaryDate),tags=String(x.tags||"").split(",").map(function(t){return t.trim();}).filter(Boolean),actions=mayDelete(x)?'<button class="tiny-button" data-action="edit-diary" data-id="'+h(x.id)+'">Edit</button><button class="danger-button" data-action="delete-diary" data-id="'+h(x.id)+'">×</button>':'<span class="muted">View only</span>';return '<article class="diary-entry"><div class="diary-date-badge"><strong>'+p.day+'</strong><span>'+p.month+'</span></div><div class="diary-entry-top"><div><h3>'+h(x.title)+'</h3><span class="writer">Written by '+h(memberName(x.createdBy))+'</span></div><span class="diary-mood">'+h(x.mood)+'</span></div><p class="diary-body">'+h(x.body)+'</p><div class="diary-entry-footer"><div class="tag-list">'+tags.map(function(t){return '<span class="tag">'+h(t)+'</span>';}).join("")+'</div><div class="row-actions">'+actions+'</div></div></article>';}).join(""); $("diaryEmpty").classList.toggle("hidden",items.length>0); }

function importantDateMatchesIso(item,iso,cellSaka) {
  if(!item.repeatYearly)return item.eventDate===iso;
  const basis=reminderBasis(item),englishMatch=String(item.eventDate).slice(5)===String(iso).slice(5),saved=String(item.calendarDate||"").split("-").map(Number);
  const sakaMatch=saved.length===3&&saved[1]===cellSaka.month&&Math.min(saved[2],sakaMonthLengths(cellSaka.year+78)[cellSaka.month-1])===cellSaka.day;
  const odiaMatch=(item.odiaMappings||[]).some(function(mapping){return mapping.gregorianDate===iso;});
  return (reminderBasisIncludes(basis,"GREGORIAN")&&englishMatch)||(reminderBasisIncludes(basis,"SAKA")&&sakaMatch)||(reminderBasisIncludes(basis,"ODIA")&&odiaMatch);
}
function renderCalendar() {
  if (!state.data) return;
  const year=state.calendarCursor.getFullYear(),month=state.calendarCursor.getMonth(),englishMonthLabel=state.calendarCursor.toLocaleDateString("en-IN",{month:"long",year:"numeric"}),odiaMonthLabel=state.calendarCursor.toLocaleDateString("or-IN-u-nu-orya",{month:"long",year:"numeric"}); const monthLabels=[];if(calendarDisplayIncludes("ENGLISH"))monthLabels.push('<span class="gregorian-month-label">'+h(englishMonthLabel)+'</span>');if(calendarDisplayIncludes("ODIA"))monthLabels.push('<span class="odia-month-label"><small>ଓଡ଼ିଆ</small>'+h(odiaMonthLabel)+'</span>');$("calendarMonthLabel").innerHTML=monthLabels.join(""); $("calendarMonthLabel").setAttribute("aria-label",[calendarDisplayIncludes("ENGLISH")?englishMonthLabel:"",calendarDisplayIncludes("ODIA")?odiaMonthLabel:""].filter(Boolean).join("; "));
  const first=new Date(year,month,1),start=new Date(year,month,1-first.getDay()),today=todayIso(),cells=[];
  for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);const iso=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");const events=[],cellSaka=gregorianToSaka(iso);
    state.data.odiaFestivals.filter(isOdiaKohinoorFestival).forEach(function(x){if(x.eventDate===iso)events.push({type:"odia-festival",title:"Odia festival: "+odiaKohinoorFestivalName(x),sourceType:"ODIA_FESTIVAL",sourceId:x.id,sourceKey:traditionKey(x.name)});});
    state.data.importantDates.forEach(function(x){if(importantDateMatchesIso(x,iso,cellSaka)){const odiaMapping=(x.odiaMappings||[]).find(function(mapping){return mapping.gregorianDate===iso;}),isOdia=!!odiaMapping;events.push({type:isOdia?"odia-reminder":"reminder",title:(x.occasionLabel||x.title)+" · "+(isOdia?formatOdiaPanjika(x,odiaMapping.odiaYear||""):reminderBasisLabel(reminderBasis(x))),sourceType:"IMPORTANT_DATE",sourceId:x.id});}});
    if(hasModuleAccess("EXPENSES"))state.data.recurringExpenses.forEach(function(x){if(recurringIsActive(x)&&x.nextDueDate===iso)events.push({type:"recurring",title:"Payment: "+x.title});});
    if(hasModuleAccess("EXPENSES"))state.data.expenses.map(normalizeExpense).forEach(function(x){if(x.status==="PLANNED"&&x.date===iso)events.push({type:"recurring",title:"Preplanned: "+(x.reason||x.category)});});
    state.data.experiences.forEach(function(x){if(x.experienceDate===iso)events.push({type:"experience",title:x.title});}); state.data.diary.forEach(function(x){if(x.diaryDate===iso)events.push({type:"diary",title:x.title});});
    const mainDay=calendarDisplayIncludes("ENGLISH")?d.getDate():new Intl.NumberFormat("or-IN-u-nu-orya").format(d.getDate()),odiaChip=calendarDisplayIncludes("ENGLISH")&&calendarDisplayIncludes("ODIA")?'<small class="odia-day-chip" title="'+h(formatOdiaScriptDate(iso))+'"><b>'+h(new Intl.NumberFormat("or-IN-u-nu-orya").format(d.getDate()))+'</b><em>ଓ</em></small>':'';
    cells.push('<div class="calendar-cell '+(d.getMonth()!==month?'other-month ':'')+(iso===today?'today':'')+'"><div class="calendar-day-pair"><span class="calendar-day">'+mainDay+'</span>'+odiaChip+'</div><div class="calendar-events">'+events.slice(0,4).map(function(e){const action=e.sourceType?' data-action="open-activities-journal-target" data-source-type="'+h(e.sourceType)+'" data-source-id="'+h(e.sourceId||"")+'" data-source-key="'+h(e.sourceKey||"")+'"':'';return '<button class="calendar-event '+e.type+'" title="'+h(e.title)+'"'+action+'>'+h(e.title)+'</button>';}).join("")+(events.length>4?'<span class="calendar-event">+'+(events.length-4)+' more</span>':"")+'</div></div>');
  } $("calendarGrid").innerHTML=cells.join("");
  renderOdiaFestivalYearbook();
}


async function loadActivitiesJournalLinks() {
  const response = await api("getActivitiesJournalLinks", {});
  state.activitiesJournalLinks = Array.isArray(response && response.links) ? response.links : [];
  state.activitiesJournalCatalog = response && response.catalog ? response.catalog : {importantDates:[],festivals:[]};
  return state.activitiesJournalLinks;
}
function activitiesJournalLinksFor(entryId) {
  return (state.activitiesJournalLinks || []).filter(function(link){return String(link.guideId) === String(entryId);});
}
function activitiesJournalLinkMatchesTarget(link, target) {
  if (!link || !target || String(link.targetType) !== String(target.targetType)) return false;
  if (target.targetType === "IMPORTANT_DATE") return String(link.targetId) === String(target.targetId);
  return String(link.targetKey || "").trim().toLowerCase().replace(/\s+/g," ") === String(target.targetKey || "").trim().toLowerCase().replace(/\s+/g," ");
}
function activitiesJournalLinkedEntriesForTarget(target, mode) {
  const field = mode === "YEARBOOK" ? "showInYearbook" : "showInCalendar";
  const ids = new Set((state.activitiesJournalLinks || []).filter(function(link){
    return activitiesJournalLinkMatchesTarget(link,target) && link[field] !== false;
  }).map(function(link){return String(link.guideId);}));
  return (state.activitiesJournalEntries || []).filter(function(entry){
    return ids.has(String(entry.id)) && String(entry.visibility || "FAMILY").toUpperCase() === "FAMILY";
  });
}
function activitiesJournalKnowledgePreview(entries) {
  entries = Array.isArray(entries) ? entries : [];
  if (!entries.length) return "";
  const chips = entries.slice(0,2).map(function(entry) {
    return '<span class="family-knowledge-chip"><b>' + h(activitiesJournalTypeLabel(entry.entryType)) + '</b> · ' + h(entry.title || "Untitled memory") + '</span>';
  }).join("");
  const more = entries.length > 2 ? '<span class="family-knowledge-more">+' + (entries.length - 2) + ' more</span>' : "";
  return '<div class="family-knowledge-preview" aria-label="Linked family knowledge">' + chips + more + '</div>';
}
function activitiesJournalPopulateLinkControls(selectedLinks) {
  selectedLinks = selectedLinks || [];
  const catalog = state.activitiesJournalCatalog || {importantDates:[],festivals:[]};
  const festivals = $("activitiesJournalFestivalLinks"), dates = $("activitiesJournalImportantDateLinks");
  const selectedFestival = new Set(selectedLinks.filter(function(x){return x.targetType === "ODIA_FESTIVAL";}).map(function(x){return String(x.targetKey||"");}));
  const selectedDates = new Set(selectedLinks.filter(function(x){return x.targetType === "IMPORTANT_DATE";}).map(function(x){return String(x.targetId||"");}));
  festivals.innerHTML = (catalog.festivals || []).map(function(item){
    return '<option value="'+h(item.targetKey)+'" '+(selectedFestival.has(String(item.targetKey))?'selected':'')+'>'+h(item.label)+'</option>';
  }).join("") || '<option disabled>No active Odia festivals in the calendar</option>';
  dates.innerHTML = (catalog.importantDates || []).map(function(item){
    return '<option value="'+h(item.targetId)+'" '+(selectedDates.has(String(item.targetId))?'selected':'')+'>'+h(item.label)+(item.repeatYearly?' · repeats yearly':'')+'</option>';
  }).join("") || '<option disabled>No active Important Dates saved</option>';
}
function activitiesJournalSelectedLinks() {
  const showInCalendar = $("activitiesJournalShowInCalendar").checked;
  const showInYearbook = $("activitiesJournalShowInYearbook").checked;
  const out = [];
  Array.from($("activitiesJournalFestivalLinks").selectedOptions).forEach(function(option){
    out.push({targetType:"ODIA_FESTIVAL",targetKey:option.value,showInCalendar:showInCalendar,showInYearbook:showInYearbook});
  });
  Array.from($("activitiesJournalImportantDateLinks").selectedOptions).forEach(function(option){
    out.push({targetType:"IMPORTANT_DATE",targetId:option.value,showInCalendar:showInCalendar,showInYearbook:false});
  });
  return out;
}
async function openActivitiesJournalForCalendarTarget(target, createNewImmediately) {
  state.activitiesJournalPreset = "ALL";
  if (createNewImmediately) {
    // This yearbook button is displayed only when no linked memory exists.
    // Open the editor first; load the long festival/date catalogue in the background.
    state.activitiesJournalTargetFilter = null;
    openActivitiesJournalDialog("", null);
    loadActivitiesJournal(true).then(function() {
      const festivalSelect = $("activitiesJournalFestivalLinks");
      const dateSelect = $("activitiesJournalImportantDateLinks");
      activitiesJournalPopulateLinkControls([]);
      Array.from(festivalSelect.options).forEach(function(option) {
        option.selected = target.targetType === "ODIA_FESTIVAL" && option.value === target.targetKey;
      });
      Array.from(dateSelect.options).forEach(function(option) {
        option.selected = target.targetType === "IMPORTANT_DATE" && option.value === target.targetId;
      });
    }).catch(function(error){toast("The editor is open, but event choices could not be refreshed: " + friendlyApiError(error), "error");});
    return;
  }
  await loadActivitiesJournal();
  const matched = activitiesJournalLinkedEntriesForTarget(target);
  if (matched.length === 1) {
    await openActivitiesJournalDialog(matched[0].id);
    return;
  }
  if (matched.length > 1) {
    state.activitiesJournalTargetFilter = target;
    $("activitiesJournalSearch").value = "";
    goTo("activities");
    renderActivitiesJournal();
    return;
  }
  state.activitiesJournalTargetFilter = null;
  await openActivitiesJournalDialog("", target);
}
function activitiesJournalTypeLabel(value) {
  return ({FESTIVAL:"Festival",ACTIVITY:"Activity",RITUAL:"Ritual",TRADITION:"Tradition",CELEBRATION:"Celebration",CUSTOM:"Custom"})[String(value||"").toUpperCase()] || "Family memory";
}
function activitiesJournalIsOwner(entry) {
  return !!entry && String(entry.ownerId || entry.createdBy || "") === String(state.data && state.data.user && state.data.user.id || "");
}
function activitiesJournalCanManage(entry) {
  if (!entry || !state.data || !state.data.user) return false;
  if (activitiesJournalIsOwner(entry)) return true;
  return String(entry.visibility || "FAMILY").toUpperCase() === "FAMILY" && isAdmin();
}
function activitiesJournalPermanentDeleteBackendReady() {
  const raw = String(state.data && state.data.backendVersion || state.backendVersion || "0.0.0");
  const parts = raw.split(".").map(function(value){return Number(value)||0;});
  const required = [1,0,54];
  for (let i=0;i<3;i++) {
    if ((parts[i]||0) > required[i]) return true;
    if ((parts[i]||0) < required[i]) return false;
  }
  return true;
}
function activitiesJournalRevisionBackendReady(versionOverride) {
  const raw = String(versionOverride || state.data && state.data.backendVersion || state.backendVersion || "0.0.0");
  const parts = raw.split(".").map(function(value){return Number(value)||0;});
  const required = [1,0,53];
  for (let i=0;i<3;i++) {
    if ((parts[i]||0) > required[i]) return true;
    if ((parts[i]||0) < required[i]) return false;
  }
  return true;
}
function activitiesJournalRevisionDateLabel(value) {
  const date = new Date(value || "");
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString("en-IN",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
}
function renderActivitiesJournalRevisionHistory(revisions) {
  const host = $("activitiesJournalHistoryList");
  if (!Array.isArray(revisions) || !revisions.length) {
    host.innerHTML = '<div class="activities-journal-history-empty"><strong>No previous revisions</strong><p>After the first edit is saved, the previous version will appear here.</p></div>';
    return;
  }
  host.innerHTML = revisions.map(function(revision) {
    const snapshot = revision.snapshot || {};
    const fields = [
      ["Significance and history",snapshot.meaning],
      ["Preparations and materials",snapshot.instructions],
      ["Rituals and activities",snapshot.rituals],
      ["Food and recipes",snapshot.food],
      ["People and responsibilities",snapshot.responsibilities],
      ["Memories and lessons",snapshot.memories]
    ].filter(function(field){return String(field[1]||"").trim();});
    const preview = fields.map(function(field) {
      return '<div class="activities-journal-history-field"><strong>'+h(field[0])+'</strong><p>'+h(field[1])+'</p></div>';
    }).join("");
    const meta = [activitiesJournalTypeLabel(snapshot.entryType),snapshot.eventDate ? formatDate(snapshot.eventDate) : "Date not set",String(snapshot.visibility||"FAMILY").toUpperCase()==="PRIVATE" ? "Private" : "Family"].join(" · ");
    return '<article class="activities-journal-history-item">'
      + '<div class="activities-journal-history-item-head"><strong>Revision '+h(revision.revisionNumber)+'</strong><time>'+h(activitiesJournalRevisionDateLabel(revision.createdAt))+'</time></div>'
      + '<h4>'+h(snapshot.title||"Untitled memory")+'</h4><small>'+h(meta)+'</small>'
      + '<details><summary>Preview saved version · '+(revision.snapshot && Array.isArray(revision.snapshot.links) ? revision.snapshot.links.length : 0)+' calendar links</summary>'
      + (preview || '<p class="activities-journal-history-no-detail">No written sections were present in this version.</p>')
      + '</details>'
      + '<button type="button" class="secondary-button" data-journal-revision-restore="'+h(revision.id)+'" data-revision-number="'+h(revision.revisionNumber)+'">Restore this version</button>'
      + '</article>';
  }).join("");
}
async function openActivitiesJournalHistory() {
  const entryId = $("activitiesJournalEntryId").value;
  if (!entryId || !activitiesJournalRevisionBackendReady()) {
    toast("Revision history requires MyFamily backend v1.0.53. Install and deploy the revision-history backend update first.", "error");
    return;
  }
  showLoading("Loading version history…");
  try {
    const result = await api("listActivitiesJournalRevisions",{id:entryId});
    renderActivitiesJournalRevisionHistory(result && result.revisions || []);
    $("activitiesJournalHistoryDialog").showModal();
  } catch (error) {
    if (!handleSessionError(error)) toast(friendlyApiError(error),"error");
  } finally {
    hideLoading();
  }
}
async function restoreActivitiesJournalRevision(revisionId, revisionNumber) {
  const entryId = $("activitiesJournalEntryId").value;
  if (!entryId || !revisionId) return;
  if (!window.confirm("Restore revision "+revisionNumber+"? The current version will first be saved as a new safety revision. Photos will remain unchanged.")) return;
  showLoading("Restoring family knowledge version…");
  try {
    await api("restoreActivitiesJournalRevision",{id:entryId,revisionId:revisionId});
    await loadActivitiesJournal(true);
    const restored = (state.activitiesJournalEntries||[]).find(function(item){return String(item.id)===String(entryId);});
    if (!restored) throw new Error("The restored entry could not be reloaded. Reopen Family Knowledge to refresh it.");
    $("activitiesJournalEntryId").value = restored.id;
    $("activitiesJournalTitle").value = restored.title || "";
    $("activitiesJournalOdiaName").value = restored.odiaName || "";
    $("activitiesJournalEventDate").value = restored.eventDate || "";
    $("activitiesJournalEntryType").value = restored.entryType || "TRADITION";
    $("activitiesJournalVisibility").value = restored.visibility || "FAMILY";
    $("activitiesJournalMeaning").value = restored.meaning || "";
    $("activitiesJournalInstructions").value = restored.instructions || "";
    $("activitiesJournalRituals").value = restored.rituals || "";
    $("activitiesJournalFood").value = restored.food || "";
    $("activitiesJournalResponsibilities").value = restored.responsibilities || "";
    $("activitiesJournalMemories").value = restored.memories || "";
    const links = activitiesJournalLinksFor(restored.id);
    activitiesJournalPopulateLinkControls(links);
    $("activitiesJournalShowInCalendar").checked = !links.length || links.some(function(link){return link.showInCalendar !== false;});
    $("activitiesJournalShowInYearbook").checked = !links.length || links.some(function(link){return link.showInYearbook !== false;});
    const isPrivate = String(restored.visibility||"FAMILY").toUpperCase()==="PRIVATE";
    $("activitiesJournalLinksSection").classList.toggle("hidden",isPrivate);
    $("activitiesJournalLinksPrivateNote").classList.toggle("hidden",!isPrivate);
    $("activitiesJournalHistoryDialog").close();
    if (state.view === "activities") renderActivitiesJournal();
    toast("Revision restored. The version replaced by this restore is also saved in history.","success");
  } catch (error) {
    if (!handleSessionError(error)) toast(friendlyApiError(error),"error");
  } finally {
    hideLoading();
  }
}

function activitiesJournalCurrentEntry() {
  return (state.activitiesJournalEntries || []).find(function(item){return item.id === state.activitiesJournalEntryId;}) || null;
}
async function loadActivitiesJournal(forceRefresh) {
  if (!state.data || !hasModuleAccess("CALENDAR")) return [];
  const now = Date.now();
  if (!forceRefresh && state.activitiesJournalLoadedAt && now - state.activitiesJournalLoadedAt < 20000) {
    return state.activitiesJournalEntries || [];
  }
  if (state.activitiesJournalLoadPromise) return state.activitiesJournalLoadPromise;
  state.activitiesJournalLoadPromise = (async function() {
    // Fetch the entries and their calendar catalogue together; neither request depends on the other.
    const results = await Promise.all([
      api("listActivitiesJournal", {visibility:"ALL"}),
      api("getActivitiesJournalLinks", {})
    ]);
    const response = results[0], linkResponse = results[1];
    state.activitiesJournalEntries = response && Array.isArray(response.entries) ? response.entries : [];
    state.activitiesJournalLinks = Array.isArray(linkResponse && linkResponse.links) ? linkResponse.links : [];
    state.activitiesJournalCatalog = linkResponse && linkResponse.catalog ? linkResponse.catalog : {importantDates:[],festivals:[]};
    state.activitiesJournalLoadedAt = Date.now();
    return state.activitiesJournalEntries;
  })();
  try { return await state.activitiesJournalLoadPromise; }
  finally { state.activitiesJournalLoadPromise = null; }
}
function activitiesJournalCompleteness(entry) {
  const fields = [
    ["Significance",entry.meaning],
    ["Preparations",entry.instructions],
    ["Rituals and activities",entry.rituals],
    ["Food and recipes",entry.food],
    ["People and responsibilities",entry.responsibilities],
    ["Memories and lessons",entry.memories]
  ];
  const complete = fields.filter(function(item){return String(item[1] || "").trim();}).length;
  return {complete:complete,total:fields.length,missing:fields.filter(function(item){return !String(item[1] || "").trim();}).map(function(item){return item[0];})};
}
function activitiesJournalUpdatedLabel(entry) {
  const raw = String(entry && (entry.updatedAt || entry.createdAt) || "").slice(0,10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "Update date unavailable";
  return "Updated " + formatDate(raw);
}
function activitiesJournalSortTimestamp(entry) {
  const value = entry && (entry.updatedAt || entry.createdAt || entry.eventDate) || "";
  const stamp = Date.parse(value);
  return Number.isFinite(stamp) ? stamp : 0;
}
async function renderActivitiesJournal() {
  const grid = $("activitiesJournalGrid");
  if (!grid || !state.data) return;
  $("activitiesJournalError").classList.add("hidden");
  grid.innerHTML = '<div class="activities-journal-loading">Loading family knowledge…</div>';
  try {
    await loadActivitiesJournal();
    const query = normalize($("activitiesJournalSearch").value);
    const year = $("activitiesJournalYear").value;
    const type = $("activitiesJournalType").value;
    const visibility = $("activitiesJournalVisibilityFilter").value;
    const sort = $("activitiesJournalSort").value || "UPDATED";
    const completenessFilter = $("activitiesJournalCompleteness").value || "ALL";
    const targetFilter = state.activitiesJournalTargetFilter;
    const journalPreset = state.activitiesJournalPreset || "ALL";
    const category = state.activitiesJournalCategory || "ALL";
    const activitiesPresetTypes = ["FESTIVAL","ACTIVITY","RITUAL","TRADITION","CELEBRATION","CUSTOM"];
    const allEntries = state.activitiesJournalEntries || [];
    $("activitiesJournalHeroTitle").textContent = journalPreset === "ACTIVITIES" ? "Activities & Rituals" : "Family Knowledge Library";
    const years = Array.from(new Set(allEntries.map(function(item){return String(item.eventDate || "").slice(0,4);}).filter(Boolean))).sort(function(a,b){return Number(b)-Number(a);});
    const yearSelect = $("activitiesJournalYear"), selectedYear = yearSelect.value;
    yearSelect.innerHTML = '<option value="">All years</option>' + years.map(function(value){return '<option value="'+h(value)+'">'+h(value)+'</option>';}).join("");
    if (years.indexOf(selectedYear) >= 0) yearSelect.value = selectedYear;

    let items = allEntries.filter(function(item) {
      const itemVisibility = String(item.visibility || "FAMILY").toUpperCase();
      const itemType = String(item.entryType || "").toUpperCase();
      const searchText = [item.title,item.odiaName,item.entryType,item.eventDate,item.meaning,item.instructions,item.rituals,item.food,item.responsibilities,item.memories,memberName(item.ownerId || item.createdBy)].join(" ");
      const completeness = activitiesJournalCompleteness(item);
      const categoryMatch =
        category === "ALL" ||
        (category === "FESTIVALS" && itemType === "FESTIVAL") ||
        (category === "ACTIVITIES" && ["ACTIVITY","RITUAL"].indexOf(itemType) >= 0) ||
        (category === "TRADITIONS" && ["TRADITION","CUSTOM"].indexOf(itemType) >= 0) ||
        (category === "CELEBRATIONS" && itemType === "CELEBRATION") ||
        (category === "RECIPES" && !!String(item.food || "").trim());
      const completenessMatch = completenessFilter === "ALL" ||
        (completenessFilter === "NEEDS_DETAILS" && completeness.complete < 4) ||
        (completenessFilter === "WELL_DOCUMENTED" && completeness.complete >= 4);
      return (!year || String(item.eventDate || "").slice(0,4) === year)
        && (!type || itemType === type)
        && (visibility === "ALL" || itemVisibility === visibility)
        && (journalPreset !== "ACTIVITIES" || activitiesPresetTypes.indexOf(itemType) >= 0)
        && categoryMatch
        && completenessMatch
        && (!targetFilter || activitiesJournalLinksFor(item.id).some(function(link){return activitiesJournalLinkMatchesTarget(link,targetFilter);}))
        && (!query || normalize(searchText).includes(query));
    });
    items.sort(function(a,b) {
      if (sort === "TITLE") return String(a.title || "").localeCompare(String(b.title || ""), "en", {sensitivity:"base"});
      if (sort === "EVENT") return String(b.eventDate || "").localeCompare(String(a.eventDate || ""));
      return activitiesJournalSortTimestamp(b) - activitiesJournalSortTimestamp(a);
    });
    $("activitiesJournalCategories").querySelectorAll("[data-journal-category]").forEach(function(button) {
      const active = button.dataset.journalCategory === category;
      button.classList.toggle("active",active);
      button.setAttribute("aria-pressed",active ? "true" : "false");
    });
    $("activitiesJournalSummary").textContent = items.length + (items.length === 1 ? " entry" : " entries") + " shown · " + allEntries.length + " accessible entries" + (journalPreset === "ACTIVITIES" ? " · Activities & rituals view" : " · Family Knowledge Library");
    $("activitiesJournalLinkedFilterBanner").classList.toggle("hidden", !targetFilter);
    $("activitiesJournalLinkedFilterText").textContent = targetFilter ? "Showing family knowledge linked to " + targetFilter.label : "";
    grid.innerHTML = items.map(function(item) {
      const isPrivate = String(item.visibility || "FAMILY").toUpperCase() === "PRIVATE";
      const summary = item.meaning || item.memories || item.instructions || item.rituals || item.food || "Open this memory to read the family story.";
      const creator = memberName(item.ownerId || item.createdBy);
      const linkedNames = activitiesJournalLinksFor(item.id).map(function(link){return link.label;});
      const completeness = activitiesJournalCompleteness(item);
      const qualityLabel = completeness.complete >= 4 ? "Well documented" : completeness.complete >= 2 ? "In progress" : "Needs more detail";
      const qualityClass = completeness.complete >= 4 ? "good" : completeness.complete >= 2 ? "progress" : "needs-work";
      const percent = Math.round(completeness.complete / completeness.total * 100);
      const missing = completeness.missing.length ? "Missing: " + completeness.missing.join(", ") : "All six knowledge sections are filled";
      return '<article class="activities-journal-card '+(isPrivate?'private':'family')+'">'
        + '<div class="activities-journal-card-top"><span class="activities-journal-type">'+h(activitiesJournalTypeLabel(item.entryType))+'</span><span class="activities-journal-visibility '+(isPrivate?'private':'family')+'">'+(isPrivate?'🔒 Private':'♡ Family')+'</span></div>'
        + '<h3>'+h(item.title || "Untitled memory")+'</h3>'
        + (item.odiaName?'<p class="activities-journal-odia">'+h(item.odiaName)+'</p>':"")
        + '<p class="activities-journal-excerpt">'+h(summary).slice(0,230)+(summary.length>230?'…':'')+'</p>'
        + '<div class="knowledge-completeness" title="'+h(missing)+'"><div class="knowledge-completeness-label"><span>Documentation</span><strong>'+completeness.complete+'/'+completeness.total+'</strong></div><div class="knowledge-completeness-track"><i class="'+qualityClass+'" style="width:'+percent+'%"></i></div><small class="'+qualityClass+'">'+qualityLabel+'</small></div>'
        + (linkedNames.length ? '<div class="activities-journal-linked-label">↗ '+h(linkedNames.slice(0,3).join(" · "))+(linkedNames.length>3?' +'+(linkedNames.length-3)+' more':'')+'</div>' : "")
        + '<div class="activities-journal-card-meta"><span>Owner: '+h(creator)+'</span><span>'+h(activitiesJournalUpdatedLabel(item))+'</span></div>'
        + '<div class="activities-journal-card-actions"><button type="button" class="secondary-button" data-journal-action="open" data-id="'+h(item.id)+'">Read memory</button>'
        + (activitiesJournalIsOwner(item) ? '<button type="button" class="tiny-button" data-journal-action="edit" data-id="'+h(item.id)+'" aria-label="Edit '+h(item.title || "family knowledge entry")+'">✎ Edit entry</button>' : "")
        + '</div></article>';
    }).join("");
    const emptyState = $("activitiesJournalEmpty");
    const emptyAction = emptyState.querySelector("[data-open-activities-journal]");
    emptyState.classList.toggle("hidden", items.length > 0);
    if (!items.length) {
      grid.innerHTML = "";
      const hasAccessibleEntries = allEntries.length > 0;
      emptyState.querySelector("h3").textContent = hasAccessibleEntries ? "No entries match these filters" : "No family knowledge entries yet";
      emptyState.querySelector("p").textContent = hasAccessibleEntries
        ? "Your accessible entries are still saved. Clear the filters to show the complete Family Knowledge list."
        : "Add the first family festival, tradition, ritual, custom or celebration memory.";
      emptyAction.textContent = hasAccessibleEntries ? "Clear filters" : "Add the first memory";
      if (hasAccessibleEntries) emptyAction.dataset.clearJournalFilters = "true";
      else delete emptyAction.dataset.clearJournalFilters;
    }
    return items;
  } catch (error) {
    grid.innerHTML = "";
    $("activitiesJournalEmpty").classList.add("hidden");
    $("activitiesJournalError").textContent = friendlyApiError(error);
    $("activitiesJournalError").classList.remove("hidden");
    return [];
  }
}
async function openActivitiesJournalDialog(entryId, target) {
  const entry = entryId ? (state.activitiesJournalEntries || []).find(function(item){return item.id === entryId;}) : null;
  const isNew = !entry;
  const isOwner = isNew || activitiesJournalIsOwner(entry);
  state.activitiesJournalEntryId = entry ? entry.id : "";
  state.pendingActivitiesJournalPhoto = null;
  $("activitiesJournalForm").reset();
  $("activitiesJournalEntryId").value = entry && entry.id || "";
  $("activitiesJournalTitle").value = entry && entry.title || "";
  $("activitiesJournalOdiaName").value = entry && entry.odiaName || "";
  $("activitiesJournalEventDate").value = entry && entry.eventDate || (isNew ? todayIso() : "");
  $("activitiesJournalEntryType").value = entry && entry.entryType || "FESTIVAL";
  $("activitiesJournalVisibility").value = entry && entry.visibility || "FAMILY";
  $("activitiesJournalMeaning").value = entry && entry.meaning || "";
  $("activitiesJournalInstructions").value = entry && entry.instructions || "";
  $("activitiesJournalRituals").value = entry && entry.rituals || "";
  $("activitiesJournalFood").value = entry && entry.food || "";
  $("activitiesJournalResponsibilities").value = entry && entry.responsibilities || "";
  $("activitiesJournalMemories").value = entry && entry.memories || "";
  const entryLinks = entry ? activitiesJournalLinksFor(entry.id) : [];
  activitiesJournalPopulateLinkControls(entryLinks);
  $("activitiesJournalLinksSection").classList.toggle("hidden", !isNew && String(entry.visibility || "FAMILY").toUpperCase() === "PRIVATE");
  $("activitiesJournalLinksReadonly").classList.toggle("hidden", isOwner || !entry || String(entry.visibility || "FAMILY").toUpperCase() === "PRIVATE");
  $("activitiesJournalLinksPrivateNote").classList.toggle("hidden", !entry || String(entry.visibility || "FAMILY").toUpperCase() !== "PRIVATE");
  $("activitiesJournalShowInCalendar").checked = true;
  $("activitiesJournalShowInYearbook").checked = true;
  $("activitiesJournalDialogTitle").textContent = isNew ? "Add a family memory" : (isOwner ? "Your family memory" : "Family memory");
  $("activitiesJournalDialogSubtitle").textContent = isNew ? "A new Family entry can be enriched by everyone. Private entries stay with you." : "Read, preserve and contribute to this family memory.";
  $("activitiesJournalReadonlyNote").classList.toggle("hidden", isOwner);
  ["activitiesJournalTitle","activitiesJournalOdiaName","activitiesJournalEventDate","activitiesJournalEntryType","activitiesJournalVisibility","activitiesJournalMeaning","activitiesJournalInstructions","activitiesJournalRituals","activitiesJournalFood","activitiesJournalResponsibilities","activitiesJournalMemories"].forEach(function(id){$(id).disabled = !isOwner;});
  $("activitiesJournalSave").classList.toggle("hidden", !isOwner);
  $("activitiesJournalArchiveEntry").classList.toggle("hidden", !entry || !activitiesJournalIsOwner(entry));
  $("activitiesJournalPermanentDelete").classList.toggle("hidden", !entry || !activitiesJournalIsOwner(entry) || !activitiesJournalPermanentDeleteBackendReady());
  $("activitiesJournalHistory").classList.toggle("hidden", !entry || !activitiesJournalIsOwner(entry));
  $("activitiesJournalPrintEntry").classList.toggle("hidden", !entry);
  $("activitiesJournalPhotoSection").classList.toggle("hidden", !entry);
  ["activitiesJournalFestivalLinks","activitiesJournalImportantDateLinks","activitiesJournalShowInCalendar","activitiesJournalShowInYearbook"].forEach(function(id){$(id).disabled = !isOwner;});
  if (!entry && target) {
    if (target.targetType === "ODIA_FESTIVAL") Array.from($("activitiesJournalFestivalLinks").options).forEach(function(o){o.selected = o.value === target.targetKey;});
    if (target.targetType === "IMPORTANT_DATE") Array.from($("activitiesJournalImportantDateLinks").options).forEach(function(o){o.selected = o.value === target.targetId;});
  }
  $("activitiesJournalPhotoUploader").classList.toggle("hidden", !entry || (String(entry.visibility || "FAMILY").toUpperCase() === "PRIVATE" && !activitiesJournalIsOwner(entry)));
  $("activitiesJournalPhotoFile").value = "";
  $("activitiesJournalPhotoCaption").value = "";
  $("activitiesJournalPhotoDate").value = "";
  $("activitiesJournalPhotoSource").value = "";
  $("activitiesJournalPhotoPreview").src = "";
  $("activitiesJournalPhotoPreview").classList.add("hidden");
  state.activitiesJournalPhotos = [];
  renderActivitiesJournalPhotos();
  openDialog("activitiesJournalDialog");
  if (entry) loadActivitiesJournalPhotos(entry.id);
}
async function saveActivitiesJournal(event) {
  event.preventDefault();
  const existingId = $("activitiesJournalEntryId").value;
  const payload = {
    id: existingId,
    title: $("activitiesJournalTitle").value.trim(),
    odiaName: $("activitiesJournalOdiaName").value.trim(),
    eventDate: $("activitiesJournalEventDate").value,
    entryType: $("activitiesJournalEntryType").value,
    visibility: $("activitiesJournalVisibility").value,
    meaning: $("activitiesJournalMeaning").value.trim(),
    instructions: $("activitiesJournalInstructions").value.trim(),
    rituals: $("activitiesJournalRituals").value.trim(),
    food: $("activitiesJournalFood").value.trim(),
    responsibilities: $("activitiesJournalResponsibilities").value.trim(),
    memories: $("activitiesJournalMemories").value.trim()
  };
  const guidance = $("activitiesJournalSaveGuidance");
  const hasKnowledgeDetail = [payload.meaning,payload.instructions,payload.rituals,payload.food,payload.responsibilities,payload.memories].some(function(value){return !!value;});
  if (!hasKnowledgeDetail) {
    if (guidance) guidance.classList.add("is-error");
    toast("Please add at least one detail in significance, preparations, rituals, food, responsibilities or memories before saving.", "error");
    $("activitiesJournalMeaning").focus();
    return;
  }
  if (guidance) guidance.classList.remove("is-error");

  showLoading(existingId ? "Saving family memory…" : "Preserving your family memory…");
  if (existingId) {
    if (!activitiesJournalRevisionBackendReady()) {
      hideLoading();
      toast("This edit is paused until the revision-history backend v1.0.53 is deployed. No changes were made.", "error");
      return;
    }
    try {
      await api("saveActivitiesJournalRevisionSnapshot",{id:existingId});
    } catch (snapshotError) {
      hideLoading();
      if (!handleSessionError(snapshotError)) toast("The previous version could not be archived, so this edit was not saved: "+friendlyApiError(snapshotError), "error");
      return;
    }
  }
  let result;
  try {
    result = await api("saveActivitiesJournal", payload);
  } catch (error) {
    hideLoading();
    if (!handleSessionError(error)) toast(friendlyApiError(error), "error");
    return;
  }
  hideLoading();
  if (!result || !result.id) {
    toast("The backend did not return a saved family-memory ID. Please check the backend execution log.", "error");
    return;
  }

  // Update the central Family Knowledge list immediately after the primary save succeeds.
  const previous = (state.activitiesJournalEntries || []).find(function(item){return String(item.id) === String(result.id);});
  const userId = state.data && state.data.user && state.data.user.id || "";
  const saved = Object.assign({}, previous || {}, payload, {
    id: result.id,
    visibility: String(result.visibility || payload.visibility || "FAMILY").toUpperCase(),
    ownerId: previous && (previous.ownerId || previous.createdBy) || userId,
    createdBy: previous && previous.createdBy || userId,
    active: true,
    updatedAt: new Date().toISOString()
  });
  const existingIndex = (state.activitiesJournalEntries || []).findIndex(function(item){return String(item.id) === String(result.id);});
  if (existingIndex >= 0) state.activitiesJournalEntries[existingIndex] = saved;
  else state.activitiesJournalEntries.unshift(saved);
  state.activitiesJournalLoadedAt = Date.now();
  state.activitiesJournalEntryId = result.id;
  $("activitiesJournalEntryId").value = result.id;
  $("activitiesJournalArchiveEntry").classList.toggle("hidden", !activitiesJournalIsOwner(saved));
  $("activitiesJournalPrintEntry").classList.remove("hidden");
  $("activitiesJournalPhotoSection").classList.remove("hidden");
  $("activitiesJournalPhotoUploader").classList.toggle("hidden", !activitiesJournalIsOwner(saved));
  state.activitiesJournalPhotos = [];
  renderActivitiesJournalPhotos();

  // The journal entry is saved at this point. Calendar-link failure must not be reported as a failed entry save.
  toast(existingId ? "Family knowledge updated." : "Family knowledge saved. You can now add photographs.", "success");
  const linksToSave = saved.visibility === "FAMILY" ? activitiesJournalSelectedLinks() : [];
  try {
    await api("saveActivitiesJournalLinks", {guideId: result.id, links: linksToSave});
    const oldLinks = (state.activitiesJournalLinks || []).filter(function(link){return String(link.guideId) !== String(result.id);});
    const catalog = state.activitiesJournalCatalog || {importantDates:[],festivals:[]};
    const newLinks = linksToSave.map(function(link) {
      let label = "";
      if (link.targetType === "ODIA_FESTIVAL") {
        const item = (catalog.festivals || []).find(function(x){return String(x.targetKey) === String(link.targetKey);});
        label = item ? item.label : link.targetKey;
      } else {
        const item = (catalog.importantDates || []).find(function(x){return String(x.targetId) === String(link.targetId);});
        label = item ? item.label : "Important date";
      }
      return Object.assign({guideId:String(result.id),label:label},link);
    });
    state.activitiesJournalLinks = oldLinks.concat(newLinks);
    if (state.view === "activities") renderActivitiesJournal();
    if (state.view === "calendar") renderCalendar();
  } catch (linkError) {
    toast("The family memory was saved, but its calendar connections were not updated: " + friendlyApiError(linkError), "error");
  }

  // Photo listing is independent of saving; don't make a successful memory save wait for it.
  loadActivitiesJournalPhotos(result.id);
}

async function permanentlyDeleteActivitiesJournalEntry() {
  const entry = activitiesJournalCurrentEntry();
  const id = $("activitiesJournalEntryId").value;
  if (!id || !entry) return;
  if (!activitiesJournalIsOwner(entry)) {
    toast("Only the entry owner can permanently delete this Family Knowledge entry.", "error");
    return;
  }
  if (!activitiesJournalPermanentDeleteBackendReady()) {
    toast("Permanent deletion requires MyFamily backend v1.0.54. Deploy that backend update first.", "error");
    return;
  }
  const title = String(entry.title || "Untitled Family Knowledge entry");
  if (!window.confirm('Permanently delete "'+title+'" and all its linked calendar records, revisions and photographs from MyFamily?')) return;
  if (!window.confirm("Final confirmation: this entry and its history will be removed from MyFamily. Its Drive photographs will be moved to Google Drive Trash. This cannot be undone from the dashboard.")) return;

  showLoading("Permanently deleting Family Knowledge…");
  try {
    const result = await api("permanentlyDeleteActivitiesJournal",{id:id});
    if (!result || result.deleted !== true) throw new Error("The backend did not confirm permanent deletion.");
    state.activitiesJournalEntries = (state.activitiesJournalEntries || []).filter(function(item){return String(item.id) !== String(id);});
    state.activitiesJournalLinks = (state.activitiesJournalLinks || []).filter(function(link){return String(link.guideId) !== String(id);});
    state.activitiesJournalPhotos = [];
    state.activitiesJournalLoadedAt = Date.now();
    if ($("activitiesJournalHistoryDialog").open) $("activitiesJournalHistoryDialog").close();
    $("activitiesJournalDialog").close();
    if (state.view === "activities") renderActivitiesJournal();
    const files = result.result && Number(result.result.driveFilesMovedToTrash || 0);
    toast("Family Knowledge permanently removed from MyFamily. "+files+" photo file(s) moved to Google Drive Trash.","success");
  } catch (error) {
    if (!handleSessionError(error)) toast(friendlyApiError(error), "error");
  } finally {
    hideLoading();
  }
}

async function archiveActivitiesJournalEntry() {
  const id = $("activitiesJournalEntryId").value;
  if (!id || !window.confirm("Archive this memory? It will be hidden from the active journal, not permanently erased.")) return;
  showLoading("Archiving family memory…");
  try {
    await api("deleteActivitiesJournal", {id:id});
    state.activitiesJournalEntries = (state.activitiesJournalEntries || []).filter(function(item){return String(item.id) !== String(id);});
    state.activitiesJournalLinks = (state.activitiesJournalLinks || []).filter(function(link){return String(link.guideId) !== String(id);});
    state.activitiesJournalLoadedAt = Date.now();
    $("activitiesJournalDialog").close();
    if (state.view === "activities") renderActivitiesJournal();
    toast("Memory archived. Its content and photographs have been retained.", "success");
  } catch (error) {
    if (!handleSessionError(error)) toast(friendlyApiError(error), "error");
  } finally { hideLoading(); }
}
async function loadActivitiesJournalPhotos(guideId) {
  try {
    const photos = await api("getTraditionGuidePhotos", {guideId:guideId});
    state.activitiesJournalPhotos = Array.isArray(photos) ? photos : [];
    renderActivitiesJournalPhotos();
  } catch (error) {
    if (!handleSessionError(error)) toast(friendlyApiError(error), "error");
  }
}
function renderActivitiesJournalPhotos() {
  const gallery = $("activitiesJournalPhotoGallery"), entry = activitiesJournalCurrentEntry();
  const items = state.activitiesJournalPhotos || [];
  const canManage = activitiesJournalCanManage(entry);
  gallery.innerHTML = items.map(function(photo) {
    const photographer = memberName(photo.createdBy || "");
    const meta = [photo.photoDate ? formatDate(photo.photoDate) : "", photographer ? "Added by " + photographer : "", photo.sourceNote || ""].filter(Boolean).join(" · ");
    const actions = canManage ? '<div class="tradition-photo-actions">'
      + (!photo.featured ? '<button type="button" class="tiny-button" data-journal-photo-action="cover" data-id="'+h(photo.id)+'">Make cover</button>' : '<span class="featured-photo-chip">★ Cover</span>')
      + '<button type="button" class="danger-button" data-journal-photo-action="archive" data-id="'+h(photo.id)+'">Archive photo</button></div>' : "";
    return '<article class="tradition-photo-card '+(photo.featured?'featured':'')+'">'
      + '<button type="button" class="tradition-photo-image" data-journal-photo-action="view" data-id="'+h(photo.id)+'"><img src="'+h(photo.thumbData||"")+'" alt="'+h(photo.caption||"Family photograph")+'" loading="lazy" decoding="async"><span>View</span></button>'
      + '<div><strong>'+h(photo.caption||photo.originalName||"Family photograph")+'</strong><small>'+h(meta)+'</small>'+actions+'</div></article>';
  }).join("");
  $("activitiesJournalPhotoEmpty").classList.toggle("hidden", items.length > 0);
}
async function previewActivitiesJournalPhoto() {
  const file = $("activitiesJournalPhotoFile").files[0];
  if (!file || !validOriginalPhotoFile(file)) return;
  showLoading("Preparing family photograph…");
  try {
    state.pendingActivitiesJournalPhoto = await prepareOriginalPhoto(file, 1800, 260);
    $("activitiesJournalPhotoPreview").src = state.pendingActivitiesJournalPhoto.displayData;
    $("activitiesJournalPhotoPreview").classList.remove("hidden");
  } catch (error) {
    if (error.message !== "Invalid photo") toast(error.message || "This photograph could not be prepared.", "error");
  } finally { hideLoading(); }
}
async function uploadActivitiesJournalPhoto() {
  const guideId = state.activitiesJournalEntryId;
  if (!guideId) return toast("Save the memory before adding photographs.", "error");
  if (!state.pendingActivitiesJournalPhoto) return toast("Choose a photograph first.", "error");
  showLoading("Saving original family photograph privately to Drive…");
  try {
    await uploadOriginalPhoto("TRADITION_GUIDE", guideId, state.pendingActivitiesJournalPhoto, {
      caption: $("activitiesJournalPhotoCaption").value.trim(),
      photoDate: $("activitiesJournalPhotoDate").value,
      sourceNote: $("activitiesJournalPhotoSource").value.trim()
    });
    state.pendingActivitiesJournalPhoto = null;
    $("activitiesJournalPhotoFile").value = "";
    $("activitiesJournalPhotoCaption").value = "";
    $("activitiesJournalPhotoDate").value = "";
    $("activitiesJournalPhotoSource").value = "";
    $("activitiesJournalPhotoPreview").src = "";
    $("activitiesJournalPhotoPreview").classList.add("hidden");
    await loadActivitiesJournalPhotos(guideId);
    toast("Photograph added to the family archive.", "success");
  } catch (error) {
    if (!handleSessionError(error)) toast(friendlyApiError(error), "error");
  } finally { hideLoading(); }
}
async function viewActivitiesJournalPhoto(id) {
  const item = (state.activitiesJournalPhotos || []).find(function(photo){return photo.id === id;});
  if (!item) return;
  $("viewerTitle").textContent = item.caption || "Family photograph";
  $("viewerMeta").textContent = [item.photoDate ? formatDate(item.photoDate) : "", memberName(item.createdBy || ""), item.sourceNote || ""].filter(Boolean).join(" · ");
  $("viewerText").textContent = "Private Drive original · authorised family journal view";
  $("viewerImage").classList.add("hidden");
  $("viewerLoading").textContent = "Loading photograph…";
  $("viewerLoading").classList.remove("hidden");
  openDialog("photoViewer");
  try {
    const result = await api("getOptimizedPhoto", {kind:"TRADITION_GUIDE", id:id});
    $("viewerImage").src = result.dataUrl;
    $("viewerImage").classList.remove("hidden");
    $("viewerLoading").classList.add("hidden");
  } catch (error) {
    if (!handleSessionError(error)) $("viewerLoading").textContent = friendlyApiError(error);
  }
}
async function archiveActivitiesJournalPhoto(id) {
  const entry = activitiesJournalCurrentEntry();
  if (!entry || !activitiesJournalCanManage(entry)) return toast("Only the entry owner or administrator can archive this photograph.", "error");
  if (!window.confirm("Archive this photograph? The original file will remain in Drive and can be recovered later.")) return;
  showLoading("Archiving photograph…");
  try {
    await api("deleteTraditionGuidePhoto", {id:id});
    await loadActivitiesJournalPhotos(entry.id);
    toast("Photograph archived; the Drive original has been retained.", "success");
  } catch (error) {
    if (!handleSessionError(error)) toast(friendlyApiError(error), "error");
  } finally { hideLoading(); }
}
async function setActivitiesJournalCover(id) {
  const entry = activitiesJournalCurrentEntry();
  if (!entry || !activitiesJournalCanManage(entry)) return toast("Only the entry owner or administrator can change the cover.", "error");
  showLoading("Updating family memory cover…");
  try {
    await api("setTraditionGuidePhotoCover", {id:id});
    await loadActivitiesJournalPhotos(entry.id);
    toast("Family memory cover updated.", "success");
  } catch (error) {
    if (!handleSessionError(error)) toast(friendlyApiError(error), "error");
  } finally { hideLoading(); }
}
function printActivitiesJournalItems(items) {
  if (!items || !items.length) return toast("There are no journal entries to print.", "error");
  const familyName = (state.data.settings && state.data.settings.familyName) || "Our Family Hub";
  const pages = items.map(function(item) {
    const sections = [
      ["Significance and history", item.meaning],
      ["Preparations and materials", item.instructions],
      ["Rituals and activities", item.rituals],
      ["Food and recipes", item.food],
      ["People and responsibilities", item.responsibilities],
      ["Memories and lessons", item.memories]
    ].filter(function(pair){return String(pair[1]||"").trim();}).map(function(pair){return '<section><h2>'+h(pair[0])+'</h2><p>'+h(pair[1]).replace(/\n/g,"<br>")+'</p></section>';}).join("");
    return '<article class="journal-print-entry"><header><span>'+h(activitiesJournalTypeLabel(item.entryType))+' · '+h(item.visibility||"FAMILY")+'</span><h1>'+h(item.title||"Family memory")+'</h1>'+(item.odiaName?'<h2>'+h(item.odiaName)+'</h2>':"")+'<small>'+h(item.eventDate?formatDate(item.eventDate):"Date not recorded")+' · Recorded by '+h(memberName(item.ownerId||item.createdBy))+'</small></header>'+sections+'</article>';
  }).join("");
  const win = window.open("", "activitiesJournalPrint", "width=980,height=850");
  if (!win) return toast("Allow pop-ups to print family memories.", "error");
  win.document.open();
  win.document.write("<!doctype html><html><head><meta charset='utf-8'><title>"+h(familyName)+" · Activities &amp; Rituals</title><style>@page{size:A4;margin:15mm}*{box-sizing:border-box}body{font-family:Georgia,serif;color:#27243a;line-height:1.65;margin:0}.journal-print-entry{page-break-after:always;padding:8mm 4mm}.journal-print-entry:last-child{page-break-after:auto}header{border-bottom:2px solid #ded8ef;padding-bottom:14px;margin-bottom:20px}header span{font:700 10px Arial;letter-spacing:2px;color:#6752c7;text-transform:uppercase}h1{font-size:28px;margin:8px 0}header h2{font-size:18px;margin:0 0 8px}header small{font:12px Arial;color:#777}section{margin:20px 0;break-inside:avoid}section h2{font:700 13px Arial;color:#6752c7;margin-bottom:6px}section p{white-space:normal;margin:0;font-size:12pt}@media screen{body{max-width:800px;margin:30px auto;padding:30px;box-shadow:0 0 20px #ddd}}</style></head><body>"+pages+"</body></html>");
  win.document.close();
  win.focus();
  win.print();
}
function printActivitiesJournalList() {
  const query = normalize($("activitiesJournalSearch").value), year = $("activitiesJournalYear").value, type = $("activitiesJournalType").value, visibility = $("activitiesJournalVisibilityFilter").value;
  const category = state.activitiesJournalCategory || "ALL", preset = state.activitiesJournalPreset || "ALL";
  const completenessFilter = $("activitiesJournalCompleteness").value || "ALL";
  let items = (state.activitiesJournalEntries || []).filter(function(item) {
    const itemVisibility = String(item.visibility || "FAMILY").toUpperCase();
    const itemType = String(item.entryType || "").toUpperCase();
    const quality = activitiesJournalCompleteness(item).complete;
    const categoryMatch = category === "ALL" ||
      (category === "FESTIVALS" && itemType === "FESTIVAL") ||
      (category === "ACTIVITIES" && ["ACTIVITY","RITUAL"].indexOf(itemType) >= 0) ||
      (category === "TRADITIONS" && ["TRADITION","CUSTOM"].indexOf(itemType) >= 0) ||
      (category === "CELEBRATIONS" && itemType === "CELEBRATION") ||
      (category === "RECIPES" && !!String(item.food || "").trim());
    return (!year || String(item.eventDate || "").slice(0,4) === year)
      && (!type || itemType === type)
      && (visibility === "ALL" || itemVisibility === visibility)
      && (preset !== "ACTIVITIES" || ["FESTIVAL","ACTIVITY","RITUAL","TRADITION","CELEBRATION","CUSTOM"].indexOf(itemType) >= 0)
      && categoryMatch
      && (completenessFilter === "ALL" || (completenessFilter === "NEEDS_DETAILS" && quality < 4) || (completenessFilter === "WELL_DOCUMENTED" && quality >= 4))
      && (!state.activitiesJournalTargetFilter || activitiesJournalLinksFor(item.id).some(function(link){return activitiesJournalLinkMatchesTarget(link,state.activitiesJournalTargetFilter);}))
      && (!query || normalize([item.title,item.odiaName,item.meaning,item.instructions,item.rituals,item.food,item.responsibilities,item.memories,memberName(item.ownerId||item.createdBy)].join(" ")).includes(query));
  });
  const sort = $("activitiesJournalSort").value || "UPDATED";
  items.sort(function(a,b){return sort === "TITLE" ? String(a.title||"").localeCompare(String(b.title||"")) : sort === "EVENT" ? String(b.eventDate||"").localeCompare(String(a.eventDate||"")) : activitiesJournalSortTimestamp(b)-activitiesJournalSortTimestamp(a);});
  printActivitiesJournalItems(items);
}
async function loadFamilyHeritageYearbookPhotos(items) {
  const byEntry = {};
  let unavailable = 0;
  // Only the Family-visible entries passed by the Yearbook caller are queried.
  const metadata = await Promise.all(items.map(async function(item) {
    try {
      const photos = await api("getTraditionGuidePhotos",{guideId:item.id});
      return {entryId:item.id,photos:Array.isArray(photos)?photos:[]};
    } catch (error) {
      unavailable += 1;
      console.warn("Yearbook photo list unavailable for entry "+item.id+": "+friendlyApiError(error));
      return {entryId:item.id,photos:[]};
    }
  }));
  const photoTasks = [];
  metadata.forEach(function(group) {
    byEntry[String(group.entryId)] = [];
    group.photos.forEach(function(photo) {
      photoTasks.push({entryId:String(group.entryId),photo:photo});
    });
  });
  // Keep a small number of full-size photo requests in flight at once.
  for (let start=0;start<photoTasks.length;start+=3) {
    const batch=photoTasks.slice(start,start+3);
    const loaded=await Promise.all(batch.map(async function(task) {
      let dataUrl="";
      try {
        const result=await api("getOptimizedPhoto",{kind:"TRADITION_GUIDE",id:task.photo.id});
        dataUrl=String(result&&result.dataUrl||"");
      } catch (error) {
        console.warn("Yearbook photo could not be loaded: "+task.photo.id+" · "+friendlyApiError(error));
        dataUrl=String(task.photo.thumbData||"");
        if (!dataUrl) unavailable+=1;
      }
      return dataUrl ? {
        dataUrl:dataUrl,
        caption:String(task.photo.caption||task.photo.originalName||"Family photograph"),
        photoDate:String(task.photo.photoDate||""),
        sourceNote:String(task.photo.sourceNote||""),
        featured:task.photo.featured===true || String(task.photo.featured).toLowerCase()==="true"
      } : null;
    }));
    loaded.forEach(function(photo,index) {
      if (photo) byEntry[batch[index].entryId].push(photo);
    });
  }
  return {byEntry:byEntry,unavailable:unavailable};
}

async function printFamilyHeritageYearbook() {
  // Open the print window immediately from the click gesture so popup blockers do not
  // close it while the journal and its private-Drive photos are being fetched.
  const win=window.open("","familyHeritageYearbook","width=1000,height=900");
  if(!win)return toast("Allow pop-ups to print the Family Heritage Yearbook.","error");
  win.document.open();
  win.document.write("<!doctype html><html><head><meta charset='utf-8'><title>Preparing Family Heritage Yearbook</title></head><body style='font:16px Arial;padding:40px;color:#554a78'>Preparing the Family Heritage Yearbook and loading shared family photographs…</body></html>");
  win.document.close();
  showLoading("Preparing Family Heritage Yearbook and photographs…");
  try {
    await loadActivitiesJournal(true);
    const items = (state.activitiesJournalEntries || []).filter(function(item){
      return String(item.visibility || "FAMILY").toUpperCase() === "FAMILY";
    }).sort(function(a,b){
      return String(a.entryType || "").localeCompare(String(b.entryType || "")) ||
        String(a.title || "").localeCompare(String(b.title || ""), "en", {sensitivity:"base"});
    });
    if (!items.length) {
      win.close();
      return toast("There are no shared family knowledge entries to include in the yearbook.", "error");
    }
    const photoResult=await loadFamilyHeritageYearbookPhotos(items);
    const photosByEntry=photoResult.byEntry;
    const photoCount=Object.keys(photosByEntry).reduce(function(total,id){return total+photosByEntry[id].length;},0);
    const familyName = (state.data.settings && state.data.settings.familyName) || "Our Family";
    const groups = {};
    items.forEach(function(item){const label=activitiesJournalTypeLabel(item.entryType);if(!groups[label])groups[label]=[];groups[label].push(item);});
    const contents = Object.keys(groups).sort().map(function(label){
      const count=groups[label].reduce(function(total,item){return total+(photosByEntry[String(item.id)]||[]).length;},0);
      return '<li>'+h(label)+' <span>'+groups[label].length+' entries · '+count+' photos</span></li>';
    }).join("");
    const chapters = Object.keys(groups).sort().map(function(label){
      const entries = groups[label].map(function(item){
        const fields = [
          ["Significance and history",item.meaning],
          ["Preparations and materials",item.instructions],
          ["Rituals and activities",item.rituals],
          ["Traditional food and recipes",item.food],
          ["People and responsibilities",item.responsibilities],
          ["Memories and lessons",item.memories]
        ].filter(function(pair){return String(pair[1]||"").trim();}).map(function(pair){
          return '<section class="book-section"><h3>'+h(pair[0])+'</h3><p>'+h(pair[1]).replace(/\n/g,"<br>")+'</p></section>';
        }).join("");
        const linked = activitiesJournalLinksFor(item.id).map(function(link){return link.label;});
        const photos=(photosByEntry[String(item.id)]||[]).map(function(photo,index){
          return '<figure class="book-photo'+(photo.featured?' featured':'')+'"><img src="'+h(photo.dataUrl)+'" alt="'+h(photo.caption)+'"><figcaption><strong>'+h(photo.caption)+'</strong>'
            +(photo.photoDate?'<span>'+h(formatDate(photo.photoDate))+'</span>':"")
            +(photo.sourceNote?'<span>'+h(photo.sourceNote)+'</span>':"")
            +'</figcaption></figure>';
        }).join("");
        const photoSection=photos?'<section class="book-photo-section"><h3>Family photographs</h3><div class="book-photo-grid">'+photos+'</div></section>':"";
        return '<article class="book-entry"><header><span>'+h(label)+'</span><h2>'+h(item.title||"Untitled family memory")+'</h2>'+(item.odiaName?'<h3>'+h(item.odiaName)+'</h3>':"")+'<small>Event date: '+h(item.eventDate?formatDate(item.eventDate):"Not recorded")+' · Preserved by '+h(memberName(item.ownerId||item.createdBy))+' · '+h(activitiesJournalUpdatedLabel(item))+'</small>'+(linked.length?'<p class="book-links">Related dates and festivals: '+h(linked.join(" · "))+'</p>':"")+'</header>'+fields+photoSection+'</article>';
      }).join("");
      return '<section class="book-chapter"><h1>'+h(label)+'</h1>'+entries+'</section>';
    }).join("");
    const photoNote=photoResult.unavailable?'<p class="empty-note">'+photoResult.unavailable+' photo list or image item(s) could not be loaded and were omitted.</p>':"";
    win.document.open();
    win.document.write("<!doctype html><html><head><meta charset='utf-8'><title>"+h(familyName)+" · Family Heritage Yearbook</title><style>@page{size:A4;margin:17mm}*{box-sizing:border-box}body{font-family:Georgia,serif;color:#28243a;line-height:1.65;margin:0}.cover{min-height:220mm;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;page-break-after:always;border:5px double #7566b5;padding:25mm}.cover .eyebrow{font:800 11px Arial;letter-spacing:3px;color:#6752c7;text-transform:uppercase}.cover h1{font-size:38px;line-height:1.12;margin:18px 0}.cover p{font:14px Arial;color:#726b83}.contents{page-break-after:always}.contents h1,.book-chapter>h1{font-size:26px;color:#41366f;border-bottom:2px solid #ddd6ef;padding-bottom:10px}.contents li{padding:7px 0;border-bottom:1px solid #eee}.contents li span{float:right;color:#777;font:11px Arial}.book-chapter{page-break-before:always}.book-entry{padding:10mm 2mm;page-break-after:always;break-inside:auto}.book-entry:last-child{page-break-after:auto}.book-entry header{border-bottom:1px solid #ded8ef;padding-bottom:12px;margin-bottom:15px}.book-entry header>span{font:800 10px Arial;letter-spacing:2px;color:#6752c7;text-transform:uppercase}.book-entry h2{font-size:25px;margin:8px 0}.book-entry header h3{font-size:18px;margin:0 0 8px}.book-entry small{font:11px Arial;color:#777}.book-links{font:11px Arial;color:#6752c7}.book-section{margin:15px 0;break-inside:avoid}.book-section h3,.book-photo-section>h3{font:700 12px Arial;color:#6752c7;margin:0 0 7px}.book-section p{font-size:11.5pt;white-space:normal;margin:0}.book-photo-section{margin:18px 0;break-inside:auto}.book-photo-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.book-photo{margin:0;border:1px solid #e4dfed;border-radius:7px;padding:7px;break-inside:avoid;page-break-inside:avoid}.book-photo img{display:block;width:100%;height:auto;max-height:120mm;object-fit:contain;background:#faf9fc}.book-photo figcaption{display:grid;gap:2px;padding:6px 2px 1px;font:10px Arial;color:#625b74}.book-photo figcaption strong{font-size:11px;color:#302a46}.book-photo figcaption span{color:#777}.empty-note{font:12px Arial;color:#777}@media screen{body{max-width:850px;margin:25px auto;padding:25px;box-shadow:0 0 20px #ddd}}@media print{.book-photo-grid{gap:8mm}}</style></head><body><div class='cover'><p class='eyebrow'>A living family archive</p><h1>"+h(familyName)+"<br>Family Heritage Yearbook</h1><p>"+items.length+" shared knowledge entries · "+photoCount+" family photographs</p><p>Traditions · Festivals · Rituals · Recipes · Memories</p><p>Prepared "+h(new Date().toLocaleDateString("en-IN",{day:"2-digit",month:"long",year:"numeric"}))+"</p></div><section class='contents'><h1>Contents</h1><ol>"+contents+"</ol><p class='empty-note'>Only entries marked Family are included. Private entries are excluded.</p>"+photoNote+"</section>"+chapters+"</body></html>");
    win.document.close();
    win.focus();
    // Wait briefly for embedded images to resolve before opening print preview.
    const images=Array.from(win.document.images);
    await Promise.all(images.map(function(image){
      if (image.complete) return Promise.resolve();
      return new Promise(function(resolve){image.addEventListener("load",resolve,{once:true});image.addEventListener("error",resolve,{once:true});setTimeout(resolve,5000);});
    }));
    win.print();
  } catch (error) {
    try { win.close(); } catch (closeError) {}
    toast(friendlyApiError(error),"error");
  } finally {
    hideLoading();
  }
}

function bindActivitiesJournalUi() {
  $("addActivitiesJournal").addEventListener("click", function(){openActivitiesJournalDialog();});
  $("activitiesJournalEmpty").addEventListener("click", function(event) {
    const button = event.target.closest("[data-open-activities-journal]");
    if (!button) return;
    if (button.dataset.clearJournalFilters === "true") {
      resetActivitiesJournalFilters();
      renderActivitiesJournal();
      return;
    }
    openActivitiesJournalDialog();
  });
  $("activitiesJournalPrint").addEventListener("click", printActivitiesJournalList);
  $("activitiesJournalPrintYearbook").addEventListener("click", printFamilyHeritageYearbook);
  $("activitiesJournalCategories").addEventListener("click", function(event) {
    const button = event.target.closest("[data-journal-category]");
    if (!button) return;
    state.activitiesJournalCategory = button.dataset.journalCategory || "ALL";
    renderActivitiesJournal();
  });
  $("activitiesJournalClearLinkFilter").addEventListener("click", function(){state.activitiesJournalTargetFilter=null;renderActivitiesJournal();});
  document.addEventListener("click", function(event) {
    const button = event.target.closest("[data-action=\"open-activities-journal-target\"]");
    if (!button) return;
    event.preventDefault();
    const type = String(button.dataset.sourceType || "").toUpperCase();
    const target = {targetType:type,targetId:button.dataset.sourceId || "",targetKey:button.dataset.sourceKey || "",label:String(button.textContent || "calendar event").replace(/[✿＋]/g,"").trim()};
    openActivitiesJournalForCalendarTarget(target, button.dataset.journalCreate === "true").catch(function(error){toast(friendlyApiError(error),"error");});
  });
  $("activitiesJournalSearch").addEventListener("input", renderActivitiesJournal);
  ["activitiesJournalYear","activitiesJournalType","activitiesJournalVisibilityFilter","activitiesJournalSort","activitiesJournalCompleteness"].forEach(function(id){$(id).addEventListener("change", renderActivitiesJournal);});
  $("activitiesJournalForm").addEventListener("submit", saveActivitiesJournal);
  $("activitiesJournalArchiveEntry").addEventListener("click", archiveActivitiesJournalEntry);
  $("activitiesJournalPermanentDelete").addEventListener("click", permanentlyDeleteActivitiesJournalEntry);
  $("activitiesJournalHistory").addEventListener("click", openActivitiesJournalHistory);
  $("activitiesJournalHistoryList").addEventListener("click", function(event){
    const button = event.target.closest("[data-journal-revision-restore]");
    if (button) restoreActivitiesJournalRevision(button.dataset.journalRevisionRestore,button.dataset.revisionNumber);
  });
  $("activitiesJournalPrintEntry").addEventListener("click", function(){const entry=activitiesJournalCurrentEntry();if(entry)printActivitiesJournalItems([entry]);});
  $("activitiesJournalPhotoFile").addEventListener("change", previewActivitiesJournalPhoto);
  $("activitiesJournalUploadPhoto").addEventListener("click", uploadActivitiesJournalPhoto);
  $("activitiesJournalGrid").addEventListener("click", function(event) {
    const button = event.target.closest("[data-journal-action]");
    if (button && (button.dataset.journalAction === "open" || button.dataset.journalAction === "edit")) openActivitiesJournalDialog(button.dataset.id);
  });
  $("activitiesJournalPhotoGallery").addEventListener("click", function(event) {
    const button = event.target.closest("[data-journal-photo-action]");
    if (!button) return;
    const action = button.dataset.journalPhotoAction, id = button.dataset.id;
    if (action === "view") viewActivitiesJournalPhoto(id);
    if (action === "archive") archiveActivitiesJournalPhoto(id);
    if (action === "cover") setActivitiesJournalCover(id);
  });
}

function odiaFestivalYears() {
  return Array.from(new Set((state.data.odiaFestivals||[]).filter(isOdiaKohinoorFestival).map(function(item){return Number(String(item.eventDate||"").slice(0,4));}).filter(Boolean))).sort(function(a,b){return b-a;});
}
function syncOdiaFestivalYearOptions() {
  const select=$("odiaFestivalYear"),years=odiaFestivalYears(),currentYear=new Date().getFullYear(),previous=Number(select.value||0);
  if(!years.length)years.push(currentYear);
  select.innerHTML=years.map(function(year){return '<option value="'+year+'">'+year+'</option>';}).join("");
  const preferred=years.indexOf(previous)>=0?previous:(years.indexOf(currentYear)>=0?currentYear:years[0]);
  select.value=String(preferred);
  return preferred;
}
function filteredOdiaFestivalYearItems() {
  const year=Number($("odiaFestivalYear").value||syncOdiaFestivalYearOptions()),query=normalize($("odiaFestivalSearch").value);
  return (state.data.odiaFestivals||[]).filter(function(item){
    if(!isOdiaKohinoorFestival(item))return false;
    if(Number(String(item.eventDate||"").slice(0,4))!==year)return false;
    if(!query)return true;
    const monthName=item.eventDate?new Date(item.eventDate+"T00:00:00Z").toLocaleDateString("en-IN",{month:"long",timeZone:"UTC"}):"";
    return normalize([item.name,item.source,item.eventDate,monthName,formatOdiaScriptDate(item.eventDate),formatOdiaFestivalPanjika(item)].join(" ")).includes(query);
  }).sort(function(a,b){return String(a.eventDate).localeCompare(String(b.eventDate))||String(a.name).localeCompare(String(b.name));});
}
function odiaFestivalPanjikaDetails(item) {
  if(item&&item.odiaMonth&&item.odiaPaksha&&item.odiaTithi)return{odiaYear:item.odiaYear||"",odiaMonth:item.odiaMonth,odiaPaksha:item.odiaPaksha,odiaTithi:item.odiaTithi};
  try{return automaticOdiaDetailsFromGregorian(item&&item.eventDate);}catch(error){return null;}
}
function formatOdiaFestivalPanjika(item) { const details=odiaFestivalPanjikaDetails(item);return details?formatOdiaPanjika(details):"Odia Panjika date unavailable"; }
function odiaFestivalMonthHeading(monthIndex,year) {
  const date=new Date(Date.UTC(year,monthIndex,1));
  const english=date.toLocaleDateString("en-IN",{month:"long",timeZone:"UTC"});
  let odia="";try{odia=date.toLocaleDateString("or-IN-u-nu-orya",{month:"long",timeZone:"UTC"});}catch(error){odia=english;}
  return '<span>'+h(english)+'</span><small>'+h(odia)+'</small>';
}
function renderOdiaFestivalYearbook() {
  if(!state.data||!$("odiaFestivalYear"))return;
  const select=$("odiaFestivalYear"),available=odiaFestivalYears();
  if(!select.options.length||!available.map(String).includes(select.value))syncOdiaFestivalYearOptions();
  const year=Number(select.value),items=filteredOdiaFestivalYearItems(),groups={};
  items.forEach(function(item){const month=Number(String(item.eventDate).slice(5,7))-1;if(!groups[month])groups[month]=[];groups[month].push(item);});
  $("odiaFestivalYearCount").textContent=items.length+" "+(items.length===1?"festival":"festivals");
  $("odiaFestivalYearList").innerHTML=Object.keys(groups).map(Number).sort(function(a,b){return a-b;}).map(function(month){
    const rows=groups[month].map(function(item){
      const date=new Date(item.eventDate+"T00:00:00Z"),weekday=date.toLocaleDateString("en-IN",{weekday:"short",timeZone:"UTC"}),target={targetType:"ODIA_FESTIVAL",targetKey:traditionKey(item.name)},linked=activitiesJournalLinkedEntriesForTarget(target,"YEARBOOK"),knowledgePreview=activitiesJournalKnowledgePreview(linked);
      const guideButton='<button class="tiny-button tradition-button" data-action="open-activities-journal-target" data-journal-create="'+(!linked.length)+'" data-source-type="ODIA_FESTIVAL" data-source-key="'+h(target.targetKey)+'">'+(linked.length?'✿ Family knowledge ('+linked.length+')':'＋ Add family knowledge')+'</button>';
      return '<article class="odia-festival-row"><time datetime="'+h(item.eventDate)+'"><strong>'+h(String(date.getUTCDate()).padStart(2,"0"))+'</strong><span>'+h(weekday)+'</span></time><div class="odia-festival-copy"><h4>'+h(odiaKohinoorFestivalName(item))+'</h4><div class="odia-festival-date-pair"><span><small>ENGLISH</small>'+h(formatEnglishDate(item.eventDate))+'</span><span class="kohinoor-date"><small>ଓଡ଼ିଆ କୋହିନୂର / ପଞ୍ଜିକା</small>'+h(formatOdiaFestivalPanjika(item))+'</span></div>'+knowledgePreview+'</div><div class="odia-festival-guide">'+(linked.length?'<span class="guide-saved-chip">Family knowledge linked</span>':'')+guideButton+'</div></article>';
    }).join("");
    return '<section class="odia-festival-month"><header><h4>'+odiaFestivalMonthHeading(month,year)+'</h4><span>'+groups[month].length+'</span></header><div>'+rows+'</div></section>';
  }).join("");
  $("odiaFestivalYearEmpty").classList.toggle("hidden",items.length>0);
  const settings=state.data.settings||{},sourceYear=settings.odiaFestivalSourceYear||"cached edition",last=settings.odiaFestivalLastRefreshAt?new Date(settings.odiaFestivalLastRefreshAt).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"not recorded";
  $("odiaFestivalYearSource").textContent="Odisha-only Kohinoor catalogue · Festival dates: IMD Rashtriya Panchang · "+sourceYear+" · last refreshed "+last+". Other-state festival calendars are excluded. Odia month, paksha and tithi use the Bhubaneswar-sunrise Panjika calculation.";
}
function printOdiaFestivalYearbook() {
  const year=Number($("odiaFestivalYear").value||new Date().getFullYear()),items=filteredOdiaFestivalYearItems();
  if(!items.length)return toast("No Odia festivals match this year and search.","error");
  const familyName=state.data.settings&&state.data.settings.familyName||"Our Family Hub",query=$("odiaFestivalSearch").value.trim(),groups={};
  items.forEach(function(item){const month=Number(String(item.eventDate).slice(5,7))-1;if(!groups[month])groups[month]=[];groups[month].push(item);});
  const monthSections=Object.keys(groups).map(Number).sort(function(a,b){return a-b;}).map(function(month){
    const date=new Date(Date.UTC(year,month,1)),english=date.toLocaleDateString("en-IN",{month:"long",timeZone:"UTC"});let odia=english;try{odia=date.toLocaleDateString("or-IN-u-nu-orya",{month:"long",timeZone:"UTC"});}catch(error){}
    return '<section class="month"><header><div><small>MONTH</small><h2>'+h(english)+'</h2><span>'+h(odia)+'</span></div><b>'+groups[month].length+'</b></header>'+groups[month].map(function(item){const d=new Date(item.eventDate+"T00:00:00Z"),weekday=d.toLocaleDateString("en-IN",{weekday:"long",timeZone:"UTC"}),guide=traditionGuideForSource("ODIA_FESTIVAL",item.id,traditionKey(item.name));return '<article><time><strong>'+h(String(d.getUTCDate()).padStart(2,"0"))+'</strong><span>'+h(weekday.slice(0,3))+'</span></time><div><h3>'+h(odiaKohinoorFestivalName(item))+'</h3><p><span><b>ENGLISH</b>'+h(formatEnglishDate(item.eventDate))+'</span><em><b>ODIA KOHINOOR / PANJIKA</b>'+h(formatOdiaFestivalPanjika(item))+'</em></p></div>'+(guide?'<b class="guide">✿ Family guide</b>':'')+'</article>';}).join("")+'</section>';
  }).join("");
  const source=state.data.settings&&state.data.settings.odiaFestivalSourceYear||"cached official edition",reportWindow=window.open("","odiaFestivalYearbook","width=1040,height=880");
  if(!reportWindow)return toast("Allow pop-ups for this page to view or print the Odia Festival Yearbook.","error");
  reportWindow.document.open();
  reportWindow.document.write("<!doctype html><html lang='en'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Odia Kohinoor Festival Yearbook "+year+" · "+h(familyName)+"</title><style>"+
    "@page{size:A4 portrait;margin:11mm}*{box-sizing:border-box}body{margin:0;padding:70px 22px 30px;color:#202238;background:#eeedf4;font:12px Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}.actions{position:fixed;z-index:5;top:0;left:0;right:0;display:flex;justify-content:center;gap:9px;padding:12px;background:#272342}.actions button{border:0;border-radius:10px;padding:10px 17px;font-weight:800;cursor:pointer}.actions .print{color:#fff;background:#7652d6}.actions .close{color:#2b2940;background:#fff}.page{width:190mm;min-height:277mm;margin:auto;padding:10mm;background:#fff;border-radius:8px;box-shadow:0 10px 35px rgba(35,31,65,.14)}.hero{display:grid;grid-template-columns:1fr auto;align-items:end;gap:8px;padding:8mm;border-radius:7mm;color:#fff;background:linear-gradient(125deg,#352878,#7654d7 55%,#c84f86)}.hero small{font-size:8px;font-weight:900;letter-spacing:2px}.hero h1{margin:3px 0 2px;font-size:24px}.hero p{margin:0;color:#e9e3ff}.year{font-size:28px;font-weight:900}.meta{display:flex;justify-content:space-between;gap:8px;padding:4mm 1mm;color:#77758b;font-size:9px}.months{columns:2;column-gap:5mm}.month{break-inside:avoid;margin:0 0 5mm;border:1px solid #e5e0ef;border-radius:4mm;overflow:hidden}.month>header{display:flex;align-items:center;justify-content:space-between;padding:3mm 4mm;background:linear-gradient(120deg,#f2edff,#fff0f5)}.month>header small{display:block;color:#8a71ba;font-size:7px;letter-spacing:1.2px}.month>header h2{display:inline;margin:0 5px 0 0;font-size:13px}.month>header span{color:#9b4771;font-weight:800}.month>header>b{display:grid;place-items:center;width:25px;height:25px;border-radius:50%;color:#fff;background:#6f51c7}.month article{display:grid;grid-template-columns:11mm minmax(0,1fr) auto;align-items:center;gap:3mm;padding:3mm 4mm;border-top:1px solid #efedf4}.month time{text-align:center}.month time strong,.month time span{display:block}.month time strong{font-size:15px;color:#6d4fc7}.month time span{font-size:7px;color:#8a8898;text-transform:uppercase}.month h3{margin:0 0 1mm;font-size:10px;line-height:1.2}.month p{display:grid;gap:2px;margin:0;color:#77758a;font-size:7.5px}.month p span,.month p em{display:grid;grid-template-columns:27mm minmax(0,1fr);gap:2mm;align-items:start}.month p b{font-size:6px;letter-spacing:.08em}.month p em{padding:1.5mm 2mm;border-left:2px solid #c64f82;border-radius:2mm;color:#853356;background:#fff0f6;font-style:normal}.month p em b{color:#b43f70}.guide{align-self:center;color:#1f7b70;font-size:7px;white-space:nowrap}.foot{margin-top:5mm;padding-top:3mm;border-top:1px solid #dedbea;color:#858296;font-size:8px;line-height:1.4}@media print{body{padding:0;background:#fff}.actions{display:none}.page{width:auto;min-height:0;padding:0;border-radius:0;box-shadow:none}.months{column-gap:4mm}}"+
    "</style></head><body><div class='actions'><button class='close' onclick='window.close()'>Close view</button><button class='print' onclick='window.print()'>Print yearbook</button></div><main class='page'><header class='hero'><div><small>ODIA KOHINOOR FESTIVAL YEARBOOK</small><h1>"+h(familyName)+"</h1><p>Odisha-only annual reference · English date + Odia Kohinoor/Panjika tithi</p></div><div class='year'>"+year+"</div></header><div class='meta'><span>"+items.length+" festivals"+(query?" · Filter: "+h(query):"")+"</span><span>Prepared "+h(new Date().toLocaleDateString("en-IN",{dateStyle:"medium"}))+"</span></div><div class='months'>"+monthSections+"</div><footer class='foot'>Odisha-only Kohinoor catalogue; festivals belonging only to other state calendars are excluded. Festival dates: IMD Rashtriya Panchang · "+h(source)+". Odia tithi uses the Bhubaneswar-sunrise calculation. Please verify rare boundary observances against your trusted printed Kohinoor edition.</footer></main></body></html>");
  reportWindow.document.close();
}

/* ---------- Family tree & family register ---------- */

function familyPersonById(id) { return (state.data.familyPeople || []).find(function(person){return person.id===id;}); }
function familyPersonName(id) { const person=familyPersonById(id); return person?person.name:""; }
function familyLifeDates(person) {
  if(person.lifeStatus==="DECEASED")return (person.birthDate?formatDate(person.birthDate):"Birth date not recorded")+" — "+(person.deathDate?formatDate(person.deathDate):"Remembered");
  return person.birthDate?("Born "+formatDate(person.birthDate)):"Birth date not recorded";
}
function familyPersonOdiaDetails(person,kind) { const prefix=kind==="birth"?"birthOdia":"deathOdia";return{odiaYear:person[prefix+"Year"]||"",odiaMonth:person[prefix+"Month"]||"",odiaPaksha:person[prefix+"Paksha"]||"",odiaTithi:person[prefix+"Tithi"]||""}; }
function familyOdiaDateMarkup(person) {
  const rows=[];if(person.birthDate&&person.birthOdiaMonth)rows.push('<span><small>DOB · ODIA</small>'+h(formatOdiaPanjika(familyPersonOdiaDetails(person,"birth")))+'</span>');if(person.deathDate&&person.deathOdiaMonth)rows.push('<span><small>DEATH · ODIA</small>'+h(formatOdiaPanjika(familyPersonOdiaDetails(person,"death")))+'</span>');return rows.length?'<div class="family-odia-date-list">'+rows.join("")+'</div>':"";
}
function familyOdiaPrintText(person,includeMissing) { const values=[];if(person.birthDate)values.push("DOB: "+(person.birthOdiaMonth?formatOdiaPanjika(familyPersonOdiaDetails(person,"birth")):(includeMissing?"Odia date not recorded":"")));if(person.lifeStatus==="DECEASED"&&person.deathDate)values.push("DOD: "+(person.deathOdiaMonth?formatOdiaPanjika(familyPersonOdiaDetails(person,"death")):(includeMissing?"Odia date not recorded":"")));return values.filter(function(value){return !/: $/.test(value);}).join(" | "); }
function familyPrintLifeDates(person) { if(person.lifeStatus==="DECEASED")return (person.birthDate?formatEnglishDate(person.birthDate):"Birth date not recorded")+" — "+(person.deathDate?formatEnglishDate(person.deathDate):"Remembered");return person.birthDate?("Born "+formatEnglishDate(person.birthDate)):"Birth date not recorded"; }
function familyGeneration(person,idMap,cache,visiting) {
  if(cache[person.id]!==undefined)return cache[person.id];
  if(visiting[person.id])return 0;
  visiting[person.id]=true;
  const parents=[person.fatherId,person.motherId].map(function(id){return idMap[id];}).filter(Boolean);
  const generation=parents.length?Math.max.apply(null,parents.map(function(parent){return familyGeneration(parent,idMap,cache,visiting);}))+1:0;
  delete visiting[person.id]; cache[person.id]=generation; return generation;
}
function familyPeopleWithGenerations(items) {
  const all=state.data.familyPeople||[],idMap={},cache={}; all.forEach(function(person){idMap[person.id]=person;});
  all.forEach(function(person){familyGeneration(person,idMap,cache,{});});
  all.forEach(function(person){if(person.spouseId&&cache[person.spouseId]!==undefined){const shared=Math.max(cache[person.id]||0,cache[person.spouseId]||0);cache[person.id]=shared;cache[person.spouseId]=shared;}});
  return items.map(function(person){return Object.assign({},person,{generation:cache[person.id]||0});});
}
function familyBranchOptions() {
  return Array.from(new Set((state.data.familyPeople||[]).map(function(person){return String(person.branch||"").trim();}).filter(Boolean))).sort(function(a,b){return a.localeCompare(b);});
}
function refreshFamilyBranchSelects() {
  const branches=familyBranchOptions();
  [["familyTreeBranch","All branches"],["familyTreePrintBranch","All branches"]].forEach(function(pair){const select=$(pair[0]),current=select.value;select.innerHTML='<option value="">'+pair[1]+'</option>'+branches.map(function(branch){return '<option value="'+h(branch)+'">'+h(branch)+'</option>';}).join("");if(branches.indexOf(current)>=0)select.value=current;});
}
function filteredFamilyPeople() {
  const q=normalize($("familyTreeSearch").value),status=$("familyTreeStatus").value,branch=$("familyTreeBranch").value;
  return (state.data.familyPeople||[]).filter(function(person){
    return (!status||person.lifeStatus===status)&&(!branch||person.branch===branch)&&(!q||normalize([person.name,person.branch,person.relationLabel,person.notes,person.birthOdiaMonth,person.birthOdiaPaksha,person.birthOdiaTithi,person.deathOdiaMonth,person.deathOdiaPaksha,person.deathOdiaTithi,familyPersonName(person.fatherId),familyPersonName(person.motherId),familyPersonName(person.spouseId)].join(" ")).includes(q));
  });
}
function familyPersonAvatar(person,photos) {
  if(photos!==false&&person.photoThumbData)return '<img src="'+h(person.photoThumbData)+'" alt="'+h(person.name)+'">';
  return '<span>'+h(String(person.name||"?").charAt(0).toUpperCase())+'</span>';
}
function familyPersonCard(person,layout) {
  const parents=[familyPersonName(person.fatherId),familyPersonName(person.motherId)].filter(Boolean).join(" & ");
  const spouse=familyPersonName(person.spouseId),remembered=person.lifeStatus==="DECEASED";
  const adminActions=isAdmin()?'<div class="family-card-actions"><button class="tiny-button" data-action="edit-family-person" data-id="'+h(person.id)+'">Edit</button><button class="tiny-button danger-text" data-action="delete-family-person" data-id="'+h(person.id)+'">Delete</button></div>':"";
  return '<article class="family-person-card '+(remembered?'remembered ':'')+'layout-'+h(layout.toLowerCase())+'"><div class="family-person-avatar">'+familyPersonAvatar(person,layout!=="COMPACT")+'</div><div class="family-person-copy"><div class="family-person-heading"><h4>'+h(person.name)+'</h4>'+(remembered?'<span class="memorial-chip">✦ Remembered</span>':'<span class="living-chip">● Living</span>')+'</div><p class="family-life-dates">'+h(familyLifeDates(person))+'</p>'+familyOdiaDateMarkup(person)+(person.relationLabel?'<p class="family-relation">'+h(person.relationLabel)+'</p>':'')+(person.branch?'<span class="family-branch-chip">'+h(person.branch)+'</span>':'')+(parents?'<small>Parents: '+h(parents)+'</small>':'')+(spouse?'<small>Spouse: '+h(spouse)+'</small>':'')+(layout!=="COMPACT"&&person.notes?'<p class="family-note">'+h(person.notes)+'</p>':'')+adminActions+'</div></article>';
}
function familyUnits(people){
  const list=people.slice().sort(function(a,b){return Number(a.sortOrder||0)-Number(b.sortOrder||0)||a.name.localeCompare(b.name);}),byId={},seen={};list.forEach(function(person){byId[person.id]=person;});
  return list.reduce(function(units,person){if(seen[person.id])return units;seen[person.id]=true;const spouse=person.spouseId&&byId[person.spouseId]&&!seen[person.spouseId]?byId[person.spouseId]:null;if(spouse)seen[spouse.id]=true;units.push({people:spouse?[person,spouse]:[person],couple:!!spouse});return units;},[]);
}
function familyUnitMarkup(unit,layout){return '<div class="family-unit '+(unit.couple?'family-couple':'family-single')+'">'+unit.people.map(function(person,index){return (index?'<span class="family-couple-link" title="Spouse / partner">♥</span>':'')+familyPersonCard(person,layout);}).join('')+'</div>';}
function renderFamilyTree() {
  if(!state.data)return;
  const folderLink=$("familyTreePhotoFolderLink"),folderUrl=state.data.familyTreePhotoFolderUrl||"";folderLink.classList.toggle("hidden",!isAdmin()||!folderUrl);if(folderUrl)folderLink.href=folderUrl;
  refreshFamilyBranchSelects();
  const all=state.data.familyPeople||[],items=familyPeopleWithGenerations(filteredFamilyPeople()),layout=$("familyTreeLayout").value||"CLASSIC",living=all.filter(function(person){return person.lifeStatus!=="DECEASED";}).length,remembered=all.length-living,generationCount=all.length?Math.max.apply(null,familyPeopleWithGenerations(all).map(function(person){return person.generation;}))+1:0;
  $("familyTreeStats").innerHTML=[['♧',all.length,'Family members'],['●',living,'Living'],['✦',remembered,'Remembered'],['↟',generationCount,'Generations'],['⌁',familyBranchOptions().length,'Branches']].map(function(stat){return '<div><span>'+stat[0]+'</span><strong>'+stat[1]+'</strong><small>'+stat[2]+'</small></div>';}).join("");
  const groups={};items.forEach(function(person){(groups[person.generation]||(groups[person.generation]=[])).push(person);});
  $("familyTreeCanvas").className="family-tree-canvas layout-"+layout.toLowerCase();
  $("familyTreeCanvas").innerHTML=Object.keys(groups).sort(function(a,b){return Number(a)-Number(b);}).map(function(key){const people=groups[key],units=familyUnits(people);return '<section class="family-generation"><div class="generation-label"><span>Generation '+(Number(key)+1)+'</span><small>'+plural(people.length,"person","people")+' · '+plural(units.length,"family unit")+'</small></div><div class="family-generation-row">'+units.map(function(unit){return familyUnitMarkup(unit,layout);}).join("")+'</div></section>';}).join("");
  $("familyTreeEmpty").classList.toggle("hidden",!!items.length);
}
function familyPersonOptions(selected,selfId,placeholder) {
  return '<option value="">'+h(placeholder)+'</option>'+(state.data.familyPeople||[]).filter(function(person){return person.id!==selfId;}).map(function(person){return '<option value="'+h(person.id)+'"'+(person.id===selected?' selected':'')+'>'+h(person.name)+(person.lifeStatus==="DECEASED"?' · remembered':'')+'</option>';}).join("");
}
function prepareFamilyPersonDialog(person) {
  const item=person||{},id=item.id||"";
  $("familyPersonForm").reset();$("familyPersonId").value=id;$("familyPersonDialogTitle").textContent=id?"Edit family member":"Add family member";
  $("familyPersonName").value=item.name||"";$("familyPersonGender").value=item.gender||"OTHER";$("familyPersonLifeStatus").value=item.lifeStatus||"LIVING";$("familyPersonBirthDate").value=item.birthDate||"";$("familyPersonDeathDate").value=item.deathDate||"";$("familyPersonRelation").value=item.relationLabel||"";$("familyPersonBranch").value=item.branch||"";$("familyPersonSortOrder").value=Number(item.sortOrder||100);$("familyPersonNotes").value=item.notes||"";
  $("familyPersonBirthReminder").value=item.birthReminderBasis||(id?((item.birthDate||"")?"GREGORIAN_ODIA":"NONE"):"GREGORIAN_ODIA");$("familyPersonDeathReminder").value=item.deathReminderBasis||(id?((item.deathDate||"")?"GREGORIAN_ODIA":"NONE"):"GREGORIAN_ODIA");$("familyPersonReminderDays").value=item.familyReminderDays||"7,1,0";
  $("familyPersonFather").innerHTML=familyPersonOptions(item.fatherId,id,"Not recorded");$("familyPersonMother").innerHTML=familyPersonOptions(item.motherId,id,"Not recorded");$("familyPersonSpouse").innerHTML=familyPersonOptions(item.spouseId,id,"Not recorded");
  const accounts=state.data.adminMembers||[];$("familyPersonLinkedMember").innerHTML='<option value="">No linked dashboard account</option>'+accounts.map(function(member){return '<option value="'+h(member.id)+'"'+(member.id===item.linkedMemberId?' selected':'')+'>'+h(member.name)+' (@'+h(member.username)+')</option>';}).join("");
  state.pendingFamilyPersonPhoto=null;state.removeFamilyPersonPhoto=false;$("familyPersonPhotoFile").value="";setFamilyPersonPhotoPreview(item.photoThumbData||"");$("removeFamilyPersonPhoto").classList.toggle("hidden",!item.hasOwnPhoto);syncFamilyPersonLifeStatus();syncFamilyPersonCalendarPreviews();
}
function syncFamilyPersonLifeStatus() { const deceased=$("familyPersonLifeStatus").value==="DECEASED";$("familyPersonDeathField").classList.toggle("hidden",!deceased);$("familyPersonDeathReminderField").classList.toggle("hidden",!deceased);$("familyDeathOdiaPreview").classList.toggle("hidden",!deceased);if(!deceased){$("familyPersonDeathDate").value="";$("familyPersonDeathReminder").value="NONE";}else if($("familyPersonDeathReminder").value==="NONE"&&!$("familyPersonId").value)$("familyPersonDeathReminder").value="GREGORIAN_ODIA";syncFamilyPersonCalendarPreviews(); }
function familyCalendarPreview(inputId,previewId,label) {
  const iso=$(inputId).value,preview=$(previewId),strong=preview.querySelector("strong");if(!iso){strong.textContent="Choose an English date";preview.classList.remove("ready");return;}
  try{const details=automaticOdiaDetailsFromGregorian(iso);strong.textContent=formatOdiaPanjika(details);preview.classList.add("ready");preview.title=label+" · "+formatEnglishDate(iso);}catch(error){strong.textContent="Odia date could not be calculated";preview.classList.remove("ready");}
}
function syncFamilyPersonCalendarPreviews() { familyCalendarPreview("familyPersonBirthDate","familyBirthOdiaPreview","Date of birth");familyCalendarPreview("familyPersonDeathDate","familyDeathOdiaPreview","Date of death"); }
function setFamilyPersonPhotoPreview(dataUrl) { $("familyPersonPhotoPreview").innerHTML=dataUrl?'<img src="'+h(dataUrl)+'" alt="Family member photo preview">':'<span>♧</span>'; }
async function previewFamilyPersonPhoto() {
  const file=$("familyPersonPhotoFile").files[0];if(!file||!validOriginalPhotoFile(file))return;showLoading("Preparing family-tree photo…");
  try{state.pendingFamilyPersonPhoto=await prepareOriginalPhoto(file,1200,200);state.removeFamilyPersonPhoto=false;setFamilyPersonPhotoPreview(state.pendingFamilyPersonPhoto.thumbData);$("removeFamilyPersonPhoto").classList.remove("hidden");}catch(error){if(error.message!=="Invalid photo")toast(error.message||"This family-tree photo could not be prepared.","error");}finally{hideLoading();}
}
function removeFamilyPersonPhoto() { state.pendingFamilyPersonPhoto=null;state.removeFamilyPersonPhoto=true;$("familyPersonPhotoFile").value="";setFamilyPersonPhotoPreview("");$("removeFamilyPersonPhoto").classList.add("hidden"); }
function editFamilyPerson(id) { const person=familyPersonById(id);if(!person||!isAdmin())return;prepareFamilyPersonDialog(person);openDialog("familyPersonDialog"); }
async function saveFamilyPerson(event) {
  event.preventDefault();if(!isAdmin())return;
  const id=$("familyPersonId").value,payload={id:id,name:$("familyPersonName").value,gender:$("familyPersonGender").value,lifeStatus:$("familyPersonLifeStatus").value,birthDate:$("familyPersonBirthDate").value,deathDate:$("familyPersonDeathDate").value,birthReminderBasis:$("familyPersonBirthReminder").value,deathReminderBasis:$("familyPersonDeathReminder").value,familyReminderDays:$("familyPersonReminderDays").value,fatherId:$("familyPersonFather").value,motherId:$("familyPersonMother").value,spouseId:$("familyPersonSpouse").value,branch:$("familyPersonBranch").value,relationLabel:$("familyPersonRelation").value,linkedMemberId:$("familyPersonLinkedMember").value,sortOrder:$("familyPersonSortOrder").value,notes:$("familyPersonNotes").value};
  showLoading("Saving family member…");try{const result=await api("saveFamilyPerson",payload),savedId=result.id;if(state.removeFamilyPersonPhoto&&id)await api("deleteFamilyPersonPhoto",{id:savedId});if(state.pendingFamilyPersonPhoto)await uploadOriginalPhoto("FAMILY_PERSON",savedId,state.pendingFamilyPersonPhoto,{});$("familyPersonDialog").close();await refreshData();toast(id?"Family member updated.":"Family member added.","success");}catch(error){if(!handleSessionError(error))toast(friendlyApiError(error),"error");}finally{hideLoading();}
}
async function importFamilyAccounts() { if(!window.confirm("Add every active dashboard account that is not already linked to the family tree?"))return;const result=await mutate("importFamilyAccounts",{},"Dashboard accounts imported into the family tree.",null,"Building family register…");if(result&&result.created===0)toast("All active dashboard accounts are already linked.","success"); }
function openFamilyTreePrintDialog() { refreshFamilyBranchSelects();$("familyTreePrintForm").reset();$("familyTreePrintPhotos").checked=true;$("familyTreePrintOdiaDates").checked=false;$("familyTreePrintOdiaDates").disabled=!isAdmin();openDialog("familyTreePrintDialog"); }
function familyPrintItems() { const branch=$("familyTreePrintBranch").value,layout=$("familyTreePrintLayout").value;return familyPeopleWithGenerations((state.data.familyPeople||[]).filter(function(person){return (!branch||person.branch===branch)&&(layout!=="MEMORIAL"||person.lifeStatus==="DECEASED");})); }
function printFamilyTree(event) {
  event.preventDefault();const layout=$("familyTreePrintLayout").value,items=familyPrintItems(),photos=$("familyTreePrintPhotos").checked,notes=$("familyTreePrintNotes").checked,odiaDates=isAdmin()&&$("familyTreePrintOdiaDates").checked,familyName=(state.data.settings&&state.data.settings.familyName)||"Our Family Hub";if(!items.length)return toast("No family members match this print selection.","error");
  const portrait=layout==="REGISTER"||layout==="MEMORIAL",report=window.open("","_blank");if(!report)return toast("Allow pop-ups to open the family print preview.","error");report.opener=null;
  let content="";
  if(layout==="REGISTER")content='<table><thead><tr><th>#</th><th>Name</th><th>Relation / branch</th><th>Life dates</th><th>Parents</th><th>Spouse</th>'+(notes?'<th>Notes</th>':'')+'</tr></thead><tbody>'+items.sort(function(a,b){return a.name.localeCompare(b.name);}).map(function(person,index){const odiaText=odiaDates?familyOdiaPrintText(person,true):"";return '<tr class="'+(person.lifeStatus==="DECEASED"?'remembered':'')+'"><td>'+(index+1)+'</td><td><strong>'+h(person.name)+'</strong></td><td>'+h([person.relationLabel,person.branch].filter(Boolean).join(" · "))+'</td><td>'+h(familyPrintLifeDates(person))+(odiaText?'<br><small class="odia"><b>ଓଡ଼ିଆ ପଞ୍ଜିକା</b>'+h(odiaText)+'</small>':'')+'</td><td>'+h([familyPersonName(person.fatherId),familyPersonName(person.motherId)].filter(Boolean).join(" & "))+'</td><td>'+h(familyPersonName(person.spouseId))+'</td>'+(notes?'<td>'+h(person.notes||"")+'</td>':'')+'</tr>';}).join("")+'</tbody></table>';
  else {
    const groups={};items.forEach(function(person){(groups[person.generation]||(groups[person.generation]=[])).push(person);});
    const printCard=function(person){const odiaText=odiaDates?familyOdiaPrintText(person,true):"";return '<article class="card '+(person.lifeStatus==="DECEASED"?'remembered':'')+'">'+(photos?'<div class="portrait">'+familyPersonAvatar(person,true)+'</div>':'')+'<div><h3>'+h(person.name)+'</h3><p>'+h(person.relationLabel||person.branch||"")+'</p><small>'+h(familyPrintLifeDates(person))+'</small>'+(odiaText?'<small class="odia"><b>ଓଡ଼ିଆ ପଞ୍ଜିକା</b>'+h(odiaText)+'</small>':'')+(notes&&person.notes?'<em>'+h(person.notes)+'</em>':'')+'</div></article>';};
    content='<div class="tree '+layout.toLowerCase()+'">'+Object.keys(groups).sort(function(a,b){return Number(a)-Number(b);}).map(function(key){const units=familyUnits(groups[key]);return '<section class="generation"><h2>Generation '+(Number(key)+1)+'</h2><div class="cards">'+units.map(function(unit){return '<div class="print-unit '+(unit.couple?'couple':'single')+'" style="display:flex;align-items:center;padding:5px;border:1px solid #e7e2f2;border-radius:15px;background:#fcfbff;break-inside:avoid">'+unit.people.map(function(person,index){return (index?'<span class="heart" style="display:grid;place-items:center;width:22px;height:22px;margin:0 -5px;z-index:1;border:2px solid white;border-radius:50%;background:#fff0f3;color:#a34763">♥</span>':'')+printCard(person);}).join('')+'</div>';}).join('')+'</div></section>';}).join('')+'</div>';
  }
  report.document.write('<!doctype html><html><head><meta charset="utf-8"><title>'+h(familyName)+' · Family '+(layout==="REGISTER"?'Register':'Tree')+'</title><style>@page{size:A4 '+(portrait?'portrait':'landscape')+';margin:10mm}*{box-sizing:border-box}body{margin:0;background:#f5f3fa;color:#25233a;font:11px Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}.page{max-width:1200px;margin:auto;background:white;min-height:100vh;padding:24px}.actions{position:sticky;top:0;text-align:right;padding:8px;background:white;border-bottom:1px solid #ddd}.actions button{margin-left:7px;padding:9px 14px;border:0;border-radius:9px;font-weight:bold;cursor:pointer}.print{background:#5f49bd;color:white}.kicker{color:#6b52c7;font-weight:800;letter-spacing:1.4px}h1{margin:5px 0 2px;font:700 28px Georgia,serif}.sub{margin:0 0 18px;color:#757086}.generation{position:relative;margin:0 0 18px;padding-top:1px}.generation h2{text-align:center;color:#6a52bd;font-size:12px;text-transform:uppercase;letter-spacing:1.4px}.cards{display:flex;justify-content:center;align-items:stretch;gap:9px;flex-wrap:wrap}.card{display:flex;gap:8px;width:190px;min-height:82px;padding:9px;border:1px solid #dcd6ee;border-top:4px solid #6752c7;border-radius:12px;background:linear-gradient(145deg,#fff,#f7f4ff);box-shadow:0 5px 14px #30255f12}.card.remembered{border-top-color:#b1747e;background:linear-gradient(145deg,#fff,#fff5f6)}.portrait{width:43px;height:43px;flex:0 0 43px;border-radius:50%;overflow:hidden;background:#e9e4fa;display:grid;place-items:center;font-size:18px;color:#5a43b0}.portrait img{width:100%;height:100%;object-fit:cover}.card h3{font-size:13px;margin:0 0 4px}.card p,.card small,.card em{display:block;margin:2px 0;color:#706b7e;font-size:9px}.odia{margin-top:5px!important;padding:4px 6px;border-left:3px solid #c85284;border-radius:4px;color:#74344f!important;background:#fff0f6;line-height:1.45}.odia b{display:block;margin-bottom:2px;color:#ae3f70;font-size:7px;letter-spacing:.06em}.compact .portrait{display:none}.compact .card{width:155px;min-height:55px}.photo .card{width:210px}.photo .portrait{width:58px;height:58px;flex-basis:58px}table{width:100%;border-collapse:collapse}th,td{padding:7px;border:1px solid #dedbe9;text-align:left;vertical-align:top}th{background:#e9e3fb;color:#48388d;font-size:9px;text-transform:uppercase}tbody tr:nth-child(even){background:#f4f8ff}tr.remembered{background:#fff3f5}.foot{margin-top:15px;text-align:right;color:#858093}@media print{body{background:#fff}.page{padding:0;max-width:none}.actions{display:none}}</style></head><body><main class="page"><div class="actions"><button onclick="window.close()">Close</button><button class="print" onclick="window.print()">Print</button></div><div class="kicker">'+h(familyName.toUpperCase())+'</div><h1>'+(layout==="MEMORIAL"?'In Loving Memory':layout==="REGISTER"?'Family Register':'Our Family Tree')+'</h1><p class="sub">'+plural(items.length,"family member","family members")+(odiaDates?' · Odia Panjika DOB/DOD included':'')+' · Prepared '+h(new Date().toLocaleDateString("en-IN",{dateStyle:"long"}))+'</p>'+content+'<p class="foot">Family history · FE v'+h(FRONTEND_VERSION)+' · BE v'+h(state.data.backendVersion||"—")+'</p></main></body></html>');report.document.close();$("familyTreePrintDialog").close();
}

function renderAdmin() {
  renderAdminHealth();
  renderQuickAddSettings();
  $("settingFamilyName").value=state.data.settings.familyName||""; $("settingCurrency").value=state.data.settings.currency||"INR"; $("settingTimezone").value=state.data.settings.timezone||"Asia/Kolkata";
  $("settingCalendarDisplayMode").value=["ENGLISH","ODIA","ENGLISH_ODIA"].includes(String(state.data.settings.calendarDisplayMode||"ENGLISH_ODIA"))?String(state.data.settings.calendarDisplayMode||"ENGLISH_ODIA"):"ENGLISH_ODIA";
  $("settingOdiaFestivalAutoEnabled").checked=String(state.data.settings.odiaFestivalAutoEnabled===undefined?"true":state.data.settings.odiaFestivalAutoEnabled).toLowerCase()!=="false";
  $("settingOdiaPersonalAutoEnabled").checked=String(state.data.settings.odiaPersonalAutoEnabled===undefined?"true":state.data.settings.odiaPersonalAutoEnabled).toLowerCase()!=="false";
  const odiaStatus=$("odiaCalendarAutoStatus"),last=state.data.settings.odiaFestivalLastRefreshAt||"",personalLast=state.data.settings.odiaPersonalLastRefreshAt||"",failure=state.data.settings.odiaFestivalLastError||state.data.settings.odiaPersonalLastError||"",statusTime=last||personalLast; odiaStatus.textContent=failure?("⚠ Cached dates retained · "+failure):statusTime?("● Automatic calendar current · "+new Date(statusTime).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})):(state.data.odiaFestivals.length?"● Automatic festival cache ready":"Not refreshed yet"); odiaStatus.classList.toggle("success",!failure&&!!(statusTime||state.data.odiaFestivals.length));
  $("settingDashboardClockHighlight").value=dashboardClockHighlight(); previewDashboardClockHighlight(dashboardClockHighlight());
  const parentsThumb=String(state.data.settings.parentsPortraitThumbData||""); state.pendingParentsPortrait=null; $("parentsPortraitFile").value=""; setParentsPortraitPreview($("adminParentsPortraitPreview"),parentsThumb); $("settingParentsPortraitCaption").value=parentsPortraitCaption(); $("removeParentsPortrait").classList.toggle("hidden",!parentsThumb); const parentsFolder=$("parentsPortraitFolderLink"),parentsFolderUrl=state.data.parentsPortraitFolderUrl||""; parentsFolder.classList.toggle("hidden",!parentsFolderUrl); if(parentsFolderUrl)parentsFolder.href=parentsFolderUrl;
  $("settingMemoryPhotoLimit").value=memoryPhotoLimit();
  $("settingTraditionPhotoLimit").value=Math.max(1,Math.min(20,Number(state.data.settings.traditionPhotoLimit||8)));
  $("settingMemoryUploadPolicy").value=state.data.settings.memoryUploadPolicy==="MEMBERS_WITH_ACCESS"?"MEMBERS_WITH_ACCESS":"ADMIN_ONLY";
  $("settingMemoryPrintPages").value=String(memoryPrintPages());
  const idleTimeoutSupported=adjustableIdleTimeoutSupported(),idleSelect=$("settingSessionIdleMinutes"),closePolicySelect=$("settingSessionClosePolicy"),idleHelp=$("sessionIdleTimeoutHelp"); idleSelect.value=String(desktopIdleTimeoutMinutes()); idleSelect.disabled=!idleTimeoutSupported; closePolicySelect.value=sessionClosePolicy(); closePolicySelect.disabled=!idleTimeoutSupported; idleHelp.textContent=idleTimeoutSupported?(Number(state.data.settings.sessionIdleMinutes)===1440?"Browser and app remember your session for up to 24 hours of inactivity. Manual sign-out ends it immediately. Use on trusted devices only.":"This device uses a 24-hour limit. Save Family settings to request 24 hours from the server as well; a shorter server limit still takes precedence."):"Deploy the matching backend to enable server session controls."; idleHelp.classList.toggle("version-warning",!idleTimeoutSupported);
  $("settingMonthlyExpenseBudget").value=Number(state.data.settings.monthlyExpenseBudget||0)||"";
  $("settingExpenseSettlementEnabled").checked=expenseSharingEnabled();
  renderSmartBudgetSettings();
  const configuredCategories=expenseCategoryConfig(), activeCategories=configuredCategories.filter(function(category){return category.active!==false;}); $("adminExpenseCategorySummary").textContent=plural(configuredCategories.length,"category","categories")+" · "+activeCategories.length+" active";
  renderQuickExpenseLinks();
  const backup=state.data.backupStatus||{}; $("automaticBackupStatus").textContent=backup.automatic?"● Monthly backup enabled":"● Monthly backup needs setup"; $("automaticBackupStatus").classList.toggle("success",!!backup.automatic); $("lastBackupText").textContent=backup.lastBackupAt?("Last backup: "+new Date(backup.lastBackupAt).toLocaleString("en-IN")+(backup.lastBackupName?" · "+backup.lastBackupName:"")):"No backup created yet."; $("backupFolderLink").classList.toggle("hidden",!backup.folderUrl); if(backup.folderUrl)$("backupFolderLink").href=backup.folderUrl;
  const storage=state.data.driveStorage||{},storageWarnings=Array.isArray(storage.warnings)?storage.warnings:[]; $("driveStorageStatus").textContent=storage.configured?("● Main folder ready · "+Number(storage.photoFolderCount||6)+" photo folders"):"● Run setup or organize now"; $("driveStorageStatus").classList.toggle("success",!!storage.configured&&!storageWarnings.length); $("driveStorageWarning").classList.toggle("hidden",!storageWarnings.length); $("driveStorageWarning").textContent=storageWarnings.length?("Manual check: "+storageWarnings.join(" ")):""; const mainFolderLink=$("driveMainFolderLink"),photoRootLink=$("drivePhotoRootLink"); mainFolderLink.classList.toggle("hidden",!storage.mainFolderUrl); photoRootLink.classList.toggle("hidden",!storage.photoRootFolderUrl); if(storage.mainFolderUrl)mainFolderLink.href=storage.mainFolderUrl;if(storage.photoRootFolderUrl)photoRootLink.href=storage.photoRootFolderUrl;
  const photoFolder=$("memberPhotoFolderLink"),folderUrl=state.data.memberPhotoFolderUrl||""; photoFolder.classList.toggle("hidden",!folderUrl); if(folderUrl)photoFolder.href=folderUrl;
  const labels={EXPENSES:"Exp",INCOME:"Income",TARGETS:"Targets",DATES:"Reminders",CALENDAR:"Calendar",PHOTOS:"Photos",EXPERIENCES:"Experiences",DIARY:"Diary",STICKY_WRITE:"Manage notifications"}; const items=state.data.adminMembers||[]; $("memberCount").textContent=plural(items.length,"person","people"); $("memberList").innerHTML=items.map(function(x){const access=x.role==="ADMIN"?"All sections · Manage notifications":(x.permissions||[]).map(function(key){return labels[key]||key;}).join(", ")||"No sections",methods=[x.passwordLoginEnabled!==false?"Password":"",x.otpLoginEnabled?"Email OTP":""].filter(Boolean).join(" + ");const emailStatus=x.email?(x.emailVerifiedAt?'<span class="identity-badge verified">✓ Email verified</span>':'<span class="identity-badge pending">Email not verified</span>'):'<span class="identity-badge muted">No email</span>',mobileStatus=x.mobile?'<span class="identity-badge muted">Mobile saved · contact only</span>':'<span class="identity-badge muted">No mobile</span>';return '<div class="member-row">'+memberAvatarMarkup(x.id,"admin")+'<div><strong>'+h(x.name)+'</strong><small>@'+h(x.username)+'</small><small>Login: '+h(methods||"Disabled")+'</small></div><div class="member-contact"><strong>'+h(x.email||"No email")+'</strong><small>'+h(x.mobile||"No mobile")+'</small><div class="identity-badges">'+emailStatus+mobileStatus+'</div><small>Access: '+h(access)+'</small></div><span class="role-chip">'+(x.role==="ADMIN"?"ADMIN":"MEMBER")+'</span><span class="active-chip '+(!x.active?'inactive':'')+'">'+(x.active?'● Active':'● Inactive')+'</span><div class="member-actions"><button class="tiny-button photo-button" data-action="manage-member-photo" data-id="'+h(x.id)+'">'+(x.photoThumbData?'Update photo':'Add photo')+'</button><button class="tiny-button" data-action="edit-member" data-id="'+h(x.id)+'">Edit</button><button class="tiny-button" data-action="set-password" data-id="'+h(x.id)+'">Set/change password</button></div></div>';}).join("");
}

function renderAdminHealth() {
  if (!isAdmin() || !state.data) return;
  const backend=String(state.data.backendVersion||state.backendVersion||""),versionsMatch=activitiesJournalRevisionBackendReady(backend);
  const members=state.data.adminMembers||[],activeMembers=members.filter(function(item){return item.active!==false;}),verifiedEmails=activeMembers.filter(function(item){return !!item.emailVerifiedAt;}).length;
  const links=state.data.quickExpenseLinks||[],now=Date.now(),activeLinks=links.filter(function(item){const start=item.validFrom?new Date(item.validFrom).getTime():0,end=item.validUntil?new Date(item.validUntil).getTime():Infinity;return item.active!==false&&start<=now&&end>=now;}).length;
  const backup=state.data.backupStatus||{},storage=state.data.driveStorage||{},settings=state.data.settings||{},calendarReady=!!(settings.odiaFestivalLastRefreshAt||(state.data.odiaFestivals||[]).length);
  $("healthVersions").textContent="FE "+FRONTEND_VERSION+" · BE "+(backend||"—");
  $("healthVersionsNote").textContent=versionsMatch?"Versions match":"Deploy both files together";
  $("healthEmail").textContent=verifiedEmails+" of "+activeMembers.length+" verified";
  $("healthEmailNote").textContent="Email-only OTP & recovery";
  $("healthMembers").textContent=activeMembers.length+" active";
  $("healthMembersNote").textContent=members.length+" total account"+(members.length===1?"":"s");
  $("healthBackup").textContent=backup.automatic?"Automatic":"Needs setup";
  $("healthBackupNote").textContent=backup.lastBackupAt?"Last copy "+new Date(backup.lastBackupAt).toLocaleDateString("en-IN"):"No completed copy yet";
  $("healthCalendar").textContent=calendarReady?"Ready":"Needs refresh";
  $("healthCalendarNote").textContent=(state.data.odiaFestivals||[]).length+" cached festival"+((state.data.odiaFestivals||[]).length===1?"":"s");
  $("healthLinks").textContent=activeLinks+" active";
  $("healthLinksNote").textContent=links.length+" configured shared link"+(links.length===1?"":"s");
  const healthy=versionsMatch&&backup.automatic&&storage.configured&&calendarReady;
  $("adminHealthOverall").textContent=healthy?"● All core systems ready":"● Review suggested";
  $("adminHealthOverall").classList.toggle("healthy",healthy);
  $("adminHealthOverall").classList.toggle("attention",!healthy);
}

async function testSystemConnections() {
  if (!isAdmin() || !state.data) return;
  const button=$("testSystemConnections"),details=$("healthTestDetails"),started=performance.now();
  button.disabled=true;
  button.textContent="Testing…";
  details.textContent="Checking the deployed backend and the services reported by your latest dashboard data…";
  details.className="health-test-details testing";
  try {
    const result=await api("version",{}),liveVersion=String(result&&result.version||"");
    state.backendVersion=liveVersion||state.backendVersion;
    const storage=state.data.driveStorage||{},backup=state.data.backupStatus||{},settings=state.data.settings||{};
    const calendarReady=!!(settings.odiaFestivalLastRefreshAt||(state.data.odiaFestivals||[]).length),backendReady=activitiesJournalRevisionBackendReady(liveVersion),elapsed=Math.max(1,Math.round(performance.now()-started));
    const checks=[backendReady?"Backend connected":"Backend version needs review",storage.configured?"Drive ready":"Drive setup needed",calendarReady?"Odia calendar ready":"Odia calendar refresh needed",backup.automatic?"Automatic backup ready":"Automatic backup needs setup"];
    details.textContent=checks.join(" · ")+" · Response "+elapsed+" ms";
    details.className="health-test-details "+(backendReady&&storage.configured&&calendarReady?"success":"attention");
    renderVersionLabels();
    renderAdminHealth();
    toast(backendReady?"Connection test completed.":"Backend responded, but its version needs review.",backendReady?"success":"error");
  } catch (error) {
    details.textContent="Backend could not be reached. Your saved data was not changed. Check the Apps Script deployment and internet connection.";
    details.className="health-test-details error";
    toast("Connection test failed: "+(error.message||"Backend unavailable"),"error");
  } finally {
    button.disabled=false;
    button.textContent="↻ Test connections";
  }
}

function renderGlobalSearch() {
  const q=normalize($("globalSearch").value); if(q.length<2){$("globalSearchResults").innerHTML='<p class="muted">Type at least 2 characters to search all family records.</p>';return;} let results=[];
  if(hasModuleAccess("EXPENSES"))state.data.expenses.forEach(function(x){const expense=normalizeExpense(x);if(normalize([expense.status,expense.category,expense.subcategory,majorPlanName(expense.majorPlanId),majorPlanPhaseName(expense.majorPlanPhaseId),expense.sentTo,expense.fromAccount,expense.reason].join(" ")).includes(q))results.push({view:"expenses",icon:expense.status==="PLANNED"?"◷":"₹",title:expense.reason||expense.sentTo,meta:(expense.status==="PLANNED"?"Preplanned · ":"")+expense.category+(expense.majorPlanId?" · "+majorPlanName(expense.majorPlanId):"")+" · "+money(x.amount)+" · "+formatDate(x.date)});});
  if(hasModuleAccess("EXPENSES"))state.data.recurringExpenses.forEach(function(x){if(normalize([x.title,x.sentTo,x.fromAccount,x.reason,x.frequency].join(" ")).includes(q))results.push({view:"expenses",icon:"↻",title:x.title,meta:(x.frequency==="YEARLY"?"Yearly":"Monthly")+" payment · due "+formatDate(x.nextDueDate)});});
  if(hasModuleAccess("EXPENSES"))state.data.majorPlans.forEach(function(x){if(normalize([x.name,x.notes,x.status,memberName(x.ownerId)].join(" ")).includes(q))results.push({view:"expenses",icon:"▣",title:x.name,meta:"Major plan · "+String(x.status||"ACTIVE")+" · "+money(x.proposedAmount)});});
  if(hasModuleAccess("INCOME"))state.data.income.forEach(function(x){if(normalize([x.source,x.category,memberName(x.receivedBy)].join(" ")).includes(q))results.push({view:"income",icon:"↗",title:x.source,meta:money(x.amount)+" · "+formatDate(x.date)});});
  if(hasModuleAccess("TARGETS"))state.data.targets.forEach(function(x){if(normalize([x.title,x.category,x.notes].join(" ")).includes(q))results.push({view:"targets",icon:"◎",title:x.title,meta:"Target · "+money(x.targetAmount)});});
  if(hasModuleAccess("DATES"))state.data.importantDates.forEach(function(x){if(normalize([x.title,x.occasionLabel,x.eventType,x.notes,x.calendarDate].join(" ")).includes(q))results.push({view:"dates",icon:"◫",title:x.occasionLabel||x.title,meta:x.eventType+" · "+reminderBasisLabel(reminderBasis(x))+" · "+formatDate(x.nextOccurrence)});});
  if(hasModuleAccess("CALENDAR"))state.data.odiaFestivals.filter(isOdiaKohinoorFestival).forEach(function(x){if(normalize([x.name,x.source].join(" ")).includes(q))results.push({view:"calendar",icon:"✿",title:odiaKohinoorFestivalName(x),meta:"Odia Kohinoor festival · "+formatDate(x.eventDate)});});
  if(hasModuleAccess("DATES"))state.data.traditionGuides.forEach(function(x){if(normalize([x.title,x.odiaName,x.meaning,x.instructions,x.rituals,x.food,x.responsibilities,x.memories].join(" ")).includes(q))results.push({view:"dates",icon:"✿",title:x.title,meta:"Family tradition & celebration guide"});});
  if(hasModuleAccess("PHOTOS"))state.data.photos.forEach(function(x){if(normalize([x.title,x.caption,memberName(x.uploadedBy)].join(" ")).includes(q))results.push({view:"photos",icon:"▧",title:x.title,meta:"Photo by "+memberName(x.uploadedBy)});});
  if(hasModuleAccess("EXPERIENCES"))state.data.experiences.forEach(function(x){if(normalize([x.title,x.place,x.story,x.tags].join(" ")).includes(q))results.push({view:"experiences",icon:"✦",title:x.title,meta:formatDate(x.experienceDate)+" · "+memberName(x.createdBy)});});
  if(hasModuleAccess("DIARY"))state.data.diary.forEach(function(x){if(normalize([x.title,x.body,x.mood,x.tags].join(" ")).includes(q))results.push({view:"diary",icon:"☷",title:x.title,meta:formatDate(x.diaryDate)+" · "+memberName(x.createdBy)});});
  state.data.familyPeople.forEach(function(x){if(normalize([x.name,x.relationLabel,x.branch,x.notes,x.birthOdiaMonth,x.birthOdiaPaksha,x.birthOdiaTithi,x.deathOdiaMonth,x.deathOdiaPaksha,x.deathOdiaTithi,familyPersonName(x.fatherId),familyPersonName(x.motherId),familyPersonName(x.spouseId)].join(" ")).includes(q))results.push({view:"family",icon:x.lifeStatus==="DECEASED"?"✦":"♧",title:x.name,meta:(x.relationLabel||"Family member")+(x.branch?" · "+x.branch:"")+(x.lifeStatus==="DECEASED"?" · Remembered":"")});});
  if(canUseNotifications())getNotificationRecords().filter(x=>x.visible).forEach(x=>{if(normalize([x.title,x.body].join(" ")).includes(q))results.push({view:"home",icon:"◉",title:x.title,meta:"Family notification",noticeId:x.id});});
  results=results.slice(0,30); $("globalSearchResults").innerHTML=results.length?results.map(function(x){return '<button class="search-result" data-search-view="'+h(x.view)+'"'+(x.noticeId?' data-search-notice="'+h(x.noticeId)+'"':'')+'><span>'+h(x.icon)+'</span><div><strong>'+h(x.title)+'</strong><small>'+h(x.meta)+'</small></div></button>';}).join(""):'<p class="muted">No matching family records.</p>'; all("[data-search-view]",$("globalSearchResults")).forEach(function(btn){btn.addEventListener("click",function(){ $("searchDialog").close(); goTo(btn.dataset.searchView); if(btn.dataset.searchNotice){const notice=all("[data-notice-id]",$("noticeList")).find(el=>el.dataset.noticeId===btn.dataset.searchNotice);if(notice)notice.scrollIntoView({block:"center",behavior:prefersReducedMotion()?"auto":"smooth"});} });});
}

const MAX_ORIGINAL_PHOTO_BYTES=20*1024*1024;
function validOriginalPhotoFile(file){if(!file)return false;if(!/^image\/(jpeg|png|webp)$/.test(file.type)){toast("Choose a JPG, PNG or WebP image.","error");return false;}if(file.size>MAX_ORIGINAL_PHOTO_BYTES){toast("The original photo must be 20 MB or smaller.","error");return false;}return true;}
async function prepareOriginalPhoto(file,displayDimension,thumbDimension){
  if(!validOriginalPhotoFile(file))throw new Error("Invalid photo");
  const displayData=await resizeImage(file,displayDimension||1600,.84),thumbData=await resizeImage(file,thumbDimension||240,.68);
  if(thumbData.length>90000)throw new Error("The dashboard thumbnail is too large. Choose a smaller image.");
  return{file:file,name:file.name.replace(/[^A-Za-z0-9._ -]/g,"_").slice(0,120),displayData:displayData,thumbData:thumbData,sizeBytes:file.size,mimeType:file.type};
}
function arrayBufferToBase64(buffer){const bytes=new Uint8Array(buffer);let binary="";const block=0x8000;for(let i=0;i<bytes.length;i+=block)binary+=String.fromCharCode.apply(null,bytes.subarray(i,Math.min(i+block,bytes.length)));return btoa(binary);}
async function uploadOriginalPhoto(targetType,targetId,prepared,metadata){
  let uploadId="";
  try{
    const started=await api("startOriginalPhotoUpload",{targetType:targetType,targetId:targetId||"",fileName:prepared.name,mimeType:prepared.mimeType,sizeBytes:prepared.sizeBytes});
    uploadId=started.uploadId;const chunkBytes=Number(started.chunkBytes)||786432,total=prepared.file.size;
    for(let start=0;start<total;start+=chunkBytes){
      const end=Math.min(start+chunkBytes,total),buffer=await prepared.file.slice(start,end).arrayBuffer();
      $("loadingText").textContent="Saving original photo to Drive… "+Math.round(end*100/total)+"%";
      await api("uploadOriginalPhotoChunk",{uploadId:uploadId,start:start,chunkData:arrayBufferToBase64(buffer)});
    }
    $("loadingText").textContent="Creating lightweight dashboard thumbnail…";
    return await api("finalizeOriginalPhotoUpload",Object.assign({uploadId:uploadId,displayData:prepared.displayData,thumbData:prepared.thumbData},metadata||{}));
  }catch(error){if(uploadId)try{await api("cancelOriginalPhotoUpload",{uploadId:uploadId});}catch(ignore){}throw error;}
}

async function previewPhoto() {
  const file=$("photoFile").files[0];if(!file||!validOriginalPhotoFile(file))return;
  showLoading("Preparing photo preview…");try{state.pendingPhoto=await prepareOriginalPhoto(file,1600,260);$("photoPreview").src=state.pendingPhoto.displayData;$("photoPreview").classList.remove("hidden");if(!$("photoTitle").value)$("photoTitle").value=file.name.replace(/\.[^.]+$/,"").replace(/[_-]+/g," ");}catch(e){if(e.message!=="Invalid photo")toast(e.message||"This photo could not be prepared.","error");}finally{hideLoading();}
}
async function previewMemberPhoto() {
  const file=$("memberPhotoFile").files[0]; if(!file||!validOriginalPhotoFile(file))return;
  showLoading("Preparing member photo…");
  try {
    state.pendingMemberPhoto=await prepareOriginalPhoto(file,1200,180);
    $("memberPhotoCurrent").innerHTML='<img src="'+h(state.pendingMemberPhoto.thumbData)+'" alt="Selected member photo preview">';
  } catch(error) { if(error.message!=="Invalid photo")toast(error.message||"This member photo could not be prepared.","error"); }
  finally { hideLoading(); }
}
async function previewParentsPortrait() {
  const file=$("parentsPortraitFile").files[0]; if(!file||!validOriginalPhotoFile(file))return;
  if(!isAdmin())return toast("Only an administrator can change the parents’ portrait.","error");
  showLoading("Preparing parents’ portrait…");
  try {
    state.pendingParentsPortrait=await prepareOriginalPhoto(file,1600,260);
    setParentsPortraitPreview($("adminParentsPortraitPreview"),state.pendingParentsPortrait.thumbData);
  } catch(error){if(error.message!=="Invalid photo")toast(error.message||"This portrait could not be prepared.","error");}
  finally{hideLoading();}
}
async function saveParentsPortrait() {
  if(!state.pendingParentsPortrait)return toast("Choose your mother and father’s photo first.","error");
  showLoading("Saving original parents’ portrait privately to Google Drive…");
  try { await uploadOriginalPhoto("PARENTS_PORTRAIT","",state.pendingParentsPortrait,{caption:$("settingParentsPortraitCaption").value.trim()}); await refreshData(); renderAdmin(); toast("Parents’ portrait updated.","success"); }
  catch(error){if(!handleSessionError(error))toast(friendlyApiError(error),"error");}
  finally{hideLoading();}
}
async function deleteParentsPortrait() {
  if(!window.confirm("Remove the parents’ portrait from the dashboard? The private Drive file will be moved to Trash."))return;
  await mutate("deleteParentsPortrait",{},"Parents’ portrait removed.",null,"Removing parents’ portrait…");
}
function setImportantDatePhotoPreview(dataUrl) {
  const preview=$("importantDatePhotoPreview");
  preview.innerHTML=dataUrl?'<img src="'+h(dataUrl)+'" alt="Reminder photo preview">':'<span>◎</span>';
  $("removeImportantDatePhoto").classList.toggle("hidden",!dataUrl);
}
async function previewImportantDatePhoto() {
  const file=$("importantDatePhotoFile").files[0]; if(!file||!validOriginalPhotoFile(file))return;
  if(!isAdmin())return toast("Only the administrator can attach reminder photos.","error");
  showLoading("Preparing reminder photo…");
  try {
    state.pendingImportantDatePhoto=await prepareOriginalPhoto(file,1400,200);
    state.removeImportantDatePhoto=false; setImportantDatePhotoPreview(state.pendingImportantDatePhoto.thumbData);
  } catch(error){if(error.message!=="Invalid photo")toast(error.message||"This reminder photo could not be prepared.","error");}
  finally{hideLoading();}
}
function removeImportantDatePhotoPreview() {
  if(!isAdmin())return;
  state.pendingImportantDatePhoto=null; state.removeImportantDatePhoto=true; $("importantDatePhotoFile").value=""; setImportantDatePhotoPreview(null);
}
function resizeImage(file,maxDimension,quality){return new Promise(function(resolve,reject){const reader=new FileReader();reader.onerror=reject;reader.onload=function(){const img=new Image();img.onerror=reject;img.onload=function(){let w=img.width,hgt=img.height;if(Math.max(w,hgt)>maxDimension){const scale=maxDimension/Math.max(w,hgt);w=Math.round(w*scale);hgt=Math.round(hgt*scale);}const canvas=document.createElement("canvas");canvas.width=w;canvas.height=hgt;const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,w,hgt);ctx.drawImage(img,0,0,w,hgt);resolve(canvas.toDataURL("image/jpeg",quality));};img.src=reader.result;};reader.readAsDataURL(file);});}
function exportCsv(filename,items,fields,headers){if(!items.length)return toast("There is no filtered data to export.","error");const lines=[(headers||fields).join(",")].concat(items.map(function(item){return fields.map(function(field){return '"'+String(item[field]==null?"":item[field]).replace(/"/g,'""')+'"';}).join(",");}));const blob=new Blob(["\ufeff"+lines.join("\n")],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(function(){URL.revokeObjectURL(url);},1000);}

function secureRequestId(prefix) {
  const bytes=new Uint32Array(4);
  if(window.crypto&&window.crypto.getRandomValues)window.crypto.getRandomValues(bytes);
  else for(let index=0;index<bytes.length;index+=1)bytes[index]=Math.floor(Math.random()*0xffffffff);
  return String(prefix||"req")+"_"+Date.now()+"_"+Array.from(bytes).map(function(value){return value.toString(36);}).join("");
}
function api(action,payload) {
  if(state.token&&action!=="logout"&&checkMobileExpiry())return Promise.reject(new Error("Your session has expired. Please sign in again."));
  return new Promise(function (resolve,reject) {
    const requestId=secureRequestId("fd"),frameName="family_api_"+requestId;
    const iframe=document.createElement("iframe"); iframe.name=frameName; iframe.hidden=true; iframe.setAttribute("aria-hidden","true"); document.body.appendChild(iframe);
    const form=document.createElement("form"); form.method="POST"; form.action=CONFIG.API_URL; form.target=frameName; form.style.display="none";
    const body=Object.assign({},payload||{}); if(["login","requestLoginOtp","verifyLoginOtp","requestPasswordResetOtp","resetPasswordWithOtp","version","getQuickExpenseLink","submitQuickExpense"].indexOf(action)<0)body.token=state.token;
    [["action",action],["requestId",requestId],["payload",JSON.stringify(body)]].forEach(function(pair){const input=document.createElement("textarea");input.name=pair[0];input.value=pair[1];form.appendChild(input);}); document.body.appendChild(form);
    const timeout=setTimeout(function(){cleanupRequest(requestId);reject(new Error("The server took too long to respond. Please try again."));},Number(CONFIG.REQUEST_TIMEOUT_MS)||60000);
    pendingRequests.set(requestId,{resolve:resolve,reject:reject,iframe:iframe,form:form,timeout:timeout}); form.submit();
  });
}
function receiveApiMessage(event) {
  let message=event.data; if(typeof message==="string"){try{message=JSON.parse(message);}catch(e){return;}} if(!message||message.familyDashboardResponse!==true||!message.requestId)return;
  const request=pendingRequests.get(message.requestId); if(!request)return;
  // Apps Script wraps HtmlService output in its own googleusercontent.com
  // sandbox iframe. The valid reply therefore comes from a descendant of our
  // target iframe, not from target.contentWindow itself. Validate the trusted
  // Apps Script origin and the unguessable pending request ID instead.
  const responseOrigin=String(event.origin||"");
  const trustedAppsScriptOrigin=responseOrigin==="https://script.google.com"||/^https:\/\/[a-z0-9-]+-script\.googleusercontent\.com$/i.test(responseOrigin);
  if(responseOrigin&&!trustedAppsScriptOrigin)return;
  cleanupRequest(message.requestId); if(message.ok)request.resolve(message.data);else request.reject(new Error(message.error||"The request failed."));
}
function cleanupRequest(id){const req=pendingRequests.get(id);if(!req)return;clearTimeout(req.timeout);req.form.remove();req.iframe.remove();pendingRequests.delete(id);}
function showLoading(text){$("loadingText").textContent=text||"Working…";$("loadingOverlay").classList.remove("hidden");$("mainContent").setAttribute("aria-busy","true");}
function hideLoading(){$("loadingOverlay").classList.add("hidden");$("mainContent").removeAttribute("aria-busy");}
function toast(message,type){
  const text=String(message||""),now=Date.now(),region=$("toastRegion");
  if(text===state.lastToastText&&now-state.lastToastAt<6000)return;
  state.lastToastText=text; state.lastToastAt=now;
  all(".toast",region).filter(function(item){return item.textContent===text;}).forEach(function(item){item.remove();});
  const el=document.createElement("div");el.className="toast "+(type||"");el.setAttribute("role",type==="error"?"alert":"status");el.textContent=text;region.appendChild(el);setTimeout(function(){el.remove();},5200);
}
function friendlyApiError(error){
  const message=(error&&error.message)||"The change could not be saved.";
  if(/UrlFetchApp\.fetch|script\.external_request/i.test(message))return "Deploy the latest backend and run repairOdiaCalendarRecords(). Personal Odia tithi conversion will then use the built-in Bhubaneswar-sunrise fallback even if the external service is unavailable.";
  return /Unknown dashboard action/i.test(message)?"Backend update required. Deploy the latest Code.gs as a New version, then refresh this page.":message;
}

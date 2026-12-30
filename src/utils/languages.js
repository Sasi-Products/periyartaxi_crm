export const languageOptions = [
 ['en','English','English'],['ta','தமிழ்','Tamil'],['hi','हिन्दी','Hindi'],['te','తెలుగు','Telugu'],['kn','ಕನ್ನಡ','Kannada'],['ml','മലയാളം','Malayalam'],['mr','मराठी','Marathi'],['bn','বাংলা','Bengali'],['gu','ગુજરાતી','Gujarati'],['pa','ਪੰਜਾਬੀ','Punjabi'],['or','ଓଡ଼ିଆ','Odia'],['as','অসমীয়া','Assamese'],['ur','اردو','Urdu'],['sa','संस्कृतम्','Sanskrit'],['ne','नेपाली','Nepali'],['brx','बड़ो','Bodo'],['doi','डोगरी','Dogri'],['ks','کٲشُر','Kashmiri'],['kok','कोंकणी','Konkani'],['mai','मैथिली','Maithili'],['mni','মৈতৈলোন্','Manipuri'],['sat','ᱥᱟᱱᱛᱟᱲᱤ','Santali'],['sd','سنڌي','Sindhi']
].map(([value,native,english])=>({value,label:native===english?english:`${native} (${english})`}));
export const languageFilters=[{value:'',label:'All languages'},...languageOptions];
export function preferredLanguage(user){const raw=user?.preferred_language??user?.preferredLanguage??user?.profile?.preferredLanguage; const code=String(raw??'').toLowerCase();return languageOptions.some(o=>o.value===code)?code:({tamil:'ta',english:'en'}[code]??'');}
export function languageLabel(code){return languageOptions.find(o=>o.value===code)?.label??'Not specified';}
export function localizedMessage(variants,code){const v=variants[code];return v?.title?.trim()&&v?.body?.trim()?v:variants.en;}

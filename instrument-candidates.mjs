// Catalog review queue; these listing proposals are NOT provider-verified or fetchable.
// Keep the seven validated pilot instruments separate and the existing provider quota unchanged.
const listing=(market,mic,currency,timezone,tickers)=>tickers.map(t=>Object.freeze({market,t,mic,currency,timezone,status:'pending_provider_verification'}))
export const CANDIDATES=Object.freeze([
 ...listing('no','XOSL','NOK','Europe/Oslo',['AKRBP','KOG','MOWI','ORK','SALM','TEL','YAR']),
 ...listing('se','XSTO','SEK','Europe/Stockholm',['ATCO_A','ERIC_B','HM_B','SAND','SEB_A','SWED_A']),
 ...listing('dk','XCSE','DKK','Europe/Copenhagen',['CARL_B','DSV','MAERSK_B','PNDORA','VWS']),
 ...listing('fi','XHEL','EUR','Europe/Helsinki',['FORTUM','KNEBV','NESTE','SAMPO','UPM']),
 ...listing('us','XNAS','USD','America/New_York',['MSFT','NVDA','AMZN','GOOGL','META','TSLA']),
 ...listing('us','XNYS','USD','America/New_York',['JPM','XOM','KO','V'])
])

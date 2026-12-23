// Which logo a Vault item gets. The pictures are in public/logos, so nothing is looked up online.

/** File name, name, words to look for in the item's name, and website addresses. A word with = in front has to be the whole name. */
const LOGOS: [id: string, name: string, words: string, sites: string][] = [
  ["gmail", "Gmail", "gmail, google mail", "mail.google.com, gmail.com"],
  ["google", "Google", "google, google account", "google.com, accounts.google.com, google.com.my"],
  ["google-drive", "Google Drive", "google drive, gdrive", "drive.google.com"],
  ["google-photos", "Google Photos", "google photos", "photos.google.com"],
  ["google-play", "Google Play", "google play, play store", "play.google.com"],
  ["youtube", "YouTube", "youtube, =yt", "youtube.com"],
  ["youtube-music", "YouTube Music", "youtube music, yt music", "music.youtube.com"],
  ["outlook", "Outlook", "outlook, hotmail, live mail", "outlook.com, outlook.live.com, hotmail.com, outlook.office.com"],
  ["microsoft", "Microsoft", "microsoft, microsoft account, =windows, office 365, microsoft 365", "microsoft.com, live.com, office.com, microsoftonline.com"],
  ["teams", "Microsoft Teams", "microsoft teams, ms teams", "teams.microsoft.com"],
  ["onedrive", "OneDrive", "onedrive, one drive", "onedrive.live.com"],
  ["yahoo", "Yahoo", "yahoo, yahoo mail, ymail", "yahoo.com"],
  ["proton", "Proton", "proton, protonmail, proton mail", "proton.me"],
  ["icloud", "iCloud", "icloud", "icloud.com"],
  ["apple", "Apple", "apple, apple id, apple account, app store", "apple.com"],
  ["samsung", "Samsung", "samsung, samsung account", "samsung.com"],
  ["huawei", "Huawei", "huawei", "huawei.com"],
  ["xiaomi", "Xiaomi", "xiaomi, mi account", "mi.com, xiaomi.com"],
  ["oppo", "OPPO", "oppo", "oppo.com"],
  ["vivo", "vivo", "vivo", "vivo.com"],
  ["lenovo", "Lenovo", "lenovo", "lenovo.com"],
  ["asus", "ASUS", "asus", "asus.com"],
  ["acer", "Acer", "acer", "acer.com"],
  ["dell", "Dell", "dell", "dell.com"],
  ["hp", "HP", "=hp", "hp.com"],
  ["instagram", "Instagram", "instagram, ig, insta", "instagram.com"],
  ["facebook", "Facebook", "facebook, fb", "facebook.com, fb.com"],
  ["messenger", "Messenger", "messenger", "messenger.com"],
  ["whatsapp", "WhatsApp", "whatsapp, =wa", "whatsapp.com"],
  ["telegram", "Telegram", "telegram", "telegram.org, t.me"],
  ["tiktok", "TikTok", "tiktok, tik tok", "tiktok.com"],
  ["x", "X", "=x, twitter", "x.com, twitter.com"],
  ["threads", "Threads", "=threads", "threads.net, threads.com"],
  ["snapchat", "Snapchat", "snapchat", "snapchat.com"],
  ["discord", "Discord", "discord", "discord.com"],
  ["linkedin", "LinkedIn", "linkedin", "linkedin.com"],
  ["reddit", "Reddit", "reddit", "reddit.com"],
  ["pinterest", "Pinterest", "pinterest", "pinterest.com"],
  ["wechat", "WeChat", "wechat, wechat pay", "wechat.com"],
  ["line", "LINE", "=line", "line.me"],
  ["zoom", "Zoom", "zoom", "zoom.us"],
  ["slack", "Slack", "slack", "slack.com"],
  ["netflix", "Netflix", "netflix", "netflix.com"],
  ["spotify", "Spotify", "spotify", "spotify.com"],
  ["disney-plus", "Disney+", "disney, disney plus, disney hotstar, hotstar", "disneyplus.com, hotstar.com"],
  ["prime-video", "Prime Video", "prime video", "primevideo.com"],
  ["hbo", "HBO Max", "hbo, hbo max", "hbomax.com, max.com"],
  ["twitch", "Twitch", "twitch", "twitch.tv"],
  ["shopee", "Shopee", "shopee", "shopee.com.my, shopee.com"],
  ["shopeepay", "ShopeePay", "shopeepay, shopee pay", ""],
  ["spaylater", "SPayLater", "spaylater, spay later", ""],
  ["lazada", "Lazada", "lazada, lazada wallet", "lazada.com.my, lazada.com"],
  ["taobao", "Taobao", "taobao", "taobao.com"],
  ["aliexpress", "AliExpress", "aliexpress", "aliexpress.com"],
  ["amazon", "Amazon", "amazon", "amazon.com"],
  ["ebay", "eBay", "ebay", "ebay.com, ebay.com.my"],
  ["uniqlo", "Uniqlo", "uniqlo", "uniqlo.com"],
  ["ikea", "IKEA", "ikea", "ikea.com"],
  ["zara", "Zara", "zara", "zara.com"],
  ["nike", "Nike", "nike", "nike.com"],
  ["adidas", "adidas", "adidas", "adidas.com, adidas.com.my"],
  ["grab", "Grab", "grab, grabfood", "grab.com"],
  ["grabpay", "GrabPay", "grabpay, grab pay", ""],
  ["foodpanda", "foodpanda", "foodpanda, food panda", "foodpanda.my"],
  ["airasia", "AirAsia", "airasia, air asia", "airasia.com"],
  ["airbnb", "Airbnb", "airbnb", "airbnb.com"],
  ["booking", "Booking.com", "=booking, booking com", "booking.com"],
  ["trip", "Trip.com", "trip com", "trip.com"],
  ["waze", "Waze", "waze", "waze.com"],
  ["uber", "Uber", "uber", "uber.com"],
  ["mcdonalds", "McDonald's", "mcdonald, mcdonalds, mcd", "mcdonalds.com.my"],
  ["starbucks", "Starbucks", "starbucks", "starbucks.com.my"],
  ["kfc", "KFC", "kfc", "kfc.com.my"],
  ["maybank", "Maybank", "maybank, maybank2u, m2u, maybank2u biz", "maybank2u.com.my, maybank.com.my, maybank.com"],
  ["mae", "MAE", "mae", ""],
  ["cimb", "CIMB", "cimb, cimb clicks, cimb octo, cimbclicks", "cimbclicks.com.my, cimb.com.my, cimb.com"],
  ["public-bank", "Public Bank", "public bank, pbe, pbebank, publicbank", "pbebank.com, publicbankgroup.com"],
  ["rhb", "RHB", "rhb", "rhbgroup.com"],
  ["hong-leong", "Hong Leong Bank", "hong leong, hlb, hong leong bank", "hlb.com.my, hongleongconnect.my"],
  ["ambank", "AmBank", "ambank, amonline", "ambankgroup.com, ambank.com.my"],
  ["bank-islam", "Bank Islam", "bank islam, bimb", "bankislam.biz, bankislam.com"],
  ["bank-rakyat", "Bank Rakyat", "bank rakyat, irakyat", "irakyat.com.my, bankrakyat.com.my"],
  ["bank-muamalat", "Bank Muamalat", "muamalat, bank muamalat", "muamalat.com.my"],
  ["bsn", "BSN", "bsn, mybsn, bank simpanan nasional", "bsn.com.my, mybsn.com.my"],
  ["agrobank", "Agrobank", "agrobank, agro bank", "agrobank.com.my"],
  ["affin", "Affin Bank", "affin, affin bank", "affinbank.com.my, affingroup.com"],
  ["alliance", "Alliance Bank", "alliance bank, alliance online", "alliancebank.com.my"],
  ["mbsb", "MBSB Bank", "mbsb", "mbsbbank.com"],
  ["gxbank", "GXBank", "gxbank, gx bank", "gxbank.my"],
  ["aeon-bank", "AEON Bank", "aeon, aeon bank", "aeonbank.com.my"],
  ["boost-bank", "Boost Bank", "boost bank", "myboostbank.co"],
  ["ryt-bank", "Ryt Bank", "ryt, ryt bank", "rytbank.my"],
  ["hsbc", "HSBC", "hsbc", "hsbc.com.my, hsbc.com"],
  ["uob", "UOB", "uob", "uob.com.my"],
  ["ocbc", "OCBC", "ocbc", "ocbc.com.my, ocbc.com"],
  ["standard-chartered", "Standard Chartered", "standard chartered", "sc.com"],
  ["citibank", "Citibank", "citibank, =citi", "citibank.com.my"],
  ["kfh", "KFH", "kfh, kuwait finance house", "kfh.com.my"],
  ["bank-of-china", "Bank of China", "bank of china", "bankofchina.com.my"],
  ["tng", "Touch 'n Go", "touch n go, touch and go, touchngo, tng, tng ewallet, tngo", "touchngo.com.my, tngdigital.com.my"],
  ["boost", "Boost", "=boost", "myboost.co, myboost.com.my"],
  ["setel", "Setel", "setel", "setel.com"],
  ["favepay", "Fave", "=fave, favepay", "myfave.com"],
  ["sarawak-pay", "Sarawak Pay", "sarawak pay, spay global", "spayglobal.my"],
  ["binfinite", "BINFINITE", "binfinite, b infinite, bcard", "binfinite.com.my"],
  ["gopayz", "GoPayz", "gopayz", "gopayz.com.my"],
  ["alipay", "Alipay", "alipay", "alipay.com"],
  ["atome", "Atome", "atome", "atome.my"],
  ["shopback", "ShopBack", "shopback", "shopback.my"],
  ["duitnow", "DuitNow", "duitnow", ""],
  ["paypal", "PayPal", "paypal", "paypal.com"],
  ["wise", "Wise", "=wise", "wise.com"],
  ["visa", "Visa", "=visa", "visa.com"],
  ["mastercard", "Mastercard", "mastercard, master card", "mastercard.com"],
  ["binance", "Binance", "binance", "binance.com"],
  ["luno", "Luno", "luno", "luno.com"],
  ["tradingview", "TradingView", "tradingview", "tradingview.com"],
  ["maxis", "Maxis", "maxis, hotlink", "maxis.com.my, hotlink.com.my"],
  ["github", "GitHub", "github", "github.com"],
  ["gitlab", "GitLab", "gitlab", "gitlab.com"],
  ["figma", "Figma", "figma", "figma.com"],
  ["canva", "Canva", "canva", "canva.com"],
  ["notion", "Notion", "notion", "notion.so, notion.com"],
  ["adobe", "Adobe", "adobe, adobe account, creative cloud", "adobe.com"],
  ["dropbox", "Dropbox", "dropbox", "dropbox.com"],
  ["trello", "Trello", "trello", "trello.com"],
  ["wordpress", "WordPress", "wordpress", "wordpress.com"],
  ["vercel", "Vercel", "vercel", "vercel.com"],
  ["cloudflare", "Cloudflare", "cloudflare", "cloudflare.com"],
  ["tailscale", "Tailscale", "tailscale", "tailscale.com"],
  ["chatgpt", "ChatGPT", "chatgpt, openai, chat gpt", "chatgpt.com, openai.com"],
  ["claude", "Claude", "claude, anthropic", "claude.ai, anthropic.com"],
  ["gemini", "Gemini", "=gemini", "gemini.google.com"],
  ["deepseek", "DeepSeek", "deepseek", "deepseek.com"],
  ["grammarly", "Grammarly", "grammarly", "grammarly.com"],
  ["duolingo", "Duolingo", "duolingo", "duolingo.com"],
  ["coursera", "Coursera", "coursera", "coursera.org"],
  ["udemy", "Udemy", "udemy", "udemy.com"],
  ["moodle", "Moodle", "moodle", "moodle.org"],
  ["zotero", "Zotero", "zotero", "zotero.org"],
  ["steam", "Steam", "steam", "steampowered.com, steamcommunity.com"],
  ["epic-games", "Epic Games", "epic games, =epic", "epicgames.com"],
  ["playstation", "PlayStation", "playstation, psn, ps5, ps4", "playstation.com"],
  ["xbox", "Xbox", "xbox", "xbox.com"],
  ["nintendo", "Nintendo", "nintendo", "nintendo.com"],
  ["roblox", "Roblox", "roblox", "roblox.com"],
  ["riot", "Riot Games", "=riot, riot games, valorant, league of legends", "riotgames.com"],
  ["strava", "Strava", "strava", "strava.com"],
  ["tp-link", "TP-Link", "tp link, tplink", "tp-link.com"],
];

/** An item's own choice: nothing (find it by name), "letter", or an uploaded picture as a data: address. */
export const LETTER = "letter";
const PICTURE = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;
export const MAX_LOGO = 150_000; // characters

export const isPicture = (logo: string | undefined): logo is string => logo !== undefined && logo.length <= MAX_LOGO && PICTURE.test(logo);
/** Drops anything that isn't one of the choices above. */
export const cleanLogo = (logo: unknown) => (typeof logo === "string" && (logo === LETTER || isPicture(logo)) ? logo : undefined);

const plain = (s: string) => s.toLowerCase().replace(/['’`]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
// Words that say nothing about the brand, so "Boost ewallet 2" is still just "boost".
const FILLER = /\b(my|akaun|account|login|app|apps|password|e ?wallet|wallet|card|kad|debit|credit|kredit|personal|work|kerja|study|\d)\b/g;

const LIST = LOGOS.map(([id, name, words, sites]) => ({ id, name, words: words.split(", "), sites: sites ? sites.split(", ") : [] }));
type Logo = (typeof LIST)[number];
export const LOGO_FILES = LIST.map((l) => `${l.id}.svg`);

function byWords(name: string): Logo | null {
  const text = ` ${plain(name)} `;
  const bare = text.replace(FILLER, " ").replace(/ +/g, " ").trim();
  let best: Logo | null = null;
  let length = 0; // the longest match wins: Google Drive before Google
  for (const logo of LIST)
    for (const w of logo.words) {
      const word = w.replace("=", "");
      const hit = w.startsWith("=") ? bare === word || text.trim() === word : text.includes(` ${word} `);
      if (hit && word.length > length) [best, length] = [logo, word.length];
    }
  return best;
}

function bySite(address: string): Logo | null {
  const host = address.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^[^/]*@/, "").split(/[/?#:]/)[0];
  let best: Logo | null = null;
  let length = 0;
  for (const logo of LIST)
    for (const site of logo.sites) if ((host === site || host.endsWith(`.${site}`)) && site.length > length) [best, length] = [logo, site.length];
  return best;
}

/** The logo for a name like "Maybank2u" or a website like "maybank2u.com.my". */
export function findLogo(item: { name: string; website?: string; username?: string }): { id: string; name: string } | null {
  const found = byWords(item.name) ?? bySite(item.website ?? "");
  if (found) return found;
  // "Email kerja" says nothing by itself, but its address does.
  return /\b(e-?mail|e-?mel)\b/i.test(item.name) && item.username?.includes("@") ? bySite(item.username) : null;
}

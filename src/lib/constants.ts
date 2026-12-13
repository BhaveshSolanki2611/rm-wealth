export interface PairConfig {
  symbol: string;
  base: string;
  quote: string;
  name: string;
  binanceSpotSymbol: string;
  binanceFuturesSymbol: string;
  futuresPriceDivisor: number;
  priceDecimals: number;
  qtyDecimals: number;
  maxLeverage: number;
  maintenanceMarginRate: number;
  makerFee: number;
  takerFee: number;
  isFutures: boolean;
  isPerpetual: boolean;
  accentColor: string;
  fallbackPrice: number;
}

export const TRADING_PAIRS: PairConfig[] = [
  { symbol: "BTCUSDT", base: "BTC", quote: "USDT", name: "Bitcoin", binanceSpotSymbol: "BTCUSDT", binanceFuturesSymbol: "BTCUSDT", futuresPriceDivisor: 1, priceDecimals: 2, qtyDecimals: 4, maxLeverage: 125, maintenanceMarginRate: 0.004, makerFee: 0.0002, takerFee: 0.0004, isFutures: true, isPerpetual: true, accentColor: "#F7931A", fallbackPrice: 47837.3 },
  { symbol: "ETHUSDT", base: "ETH", quote: "USDT", name: "Ethereum", binanceSpotSymbol: "ETHUSDT", binanceFuturesSymbol: "ETHUSDT", futuresPriceDivisor: 1, priceDecimals: 2, qtyDecimals: 3, maxLeverage: 125, maintenanceMarginRate: 0.005, makerFee: 0.0002, takerFee: 0.0004, isFutures: true, isPerpetual: true, accentColor: "#627EEA", fallbackPrice: 1481.39 },
  { symbol: "SOLUSDT", base: "SOL", quote: "USDT", name: "Solana", binanceSpotSymbol: "SOLUSDT", binanceFuturesSymbol: "SOLUSDT", futuresPriceDivisor: 1, priceDecimals: 2, qtyDecimals: 2, maxLeverage: 100, maintenanceMarginRate: 0.005, makerFee: 0.0002, takerFee: 0.0004, isFutures: true, isPerpetual: true, accentColor: "#14F195", fallbackPrice: 57.66 },
  { symbol: "XRPUSDT", base: "XRP", quote: "USDT", name: "Ripple", binanceSpotSymbol: "XRPUSDT", binanceFuturesSymbol: "XRPUSDT", futuresPriceDivisor: 1, priceDecimals: 4, qtyDecimals: 1, maxLeverage: 75, maintenanceMarginRate: 0.006, makerFee: 0.0002, takerFee: 0.0004, isFutures: true, isPerpetual: true, accentColor: "#38BDF8", fallbackPrice: 0.7832 },
  { symbol: "BNBUSDT", base: "BNB", quote: "USDT", name: "BNB", binanceSpotSymbol: "BNBUSDT", binanceFuturesSymbol: "BNBUSDT", futuresPriceDivisor: 1, priceDecimals: 2, qtyDecimals: 2, maxLeverage: 100, maintenanceMarginRate: 0.005, makerFee: 0.0002, takerFee: 0.0004, isFutures: true, isPerpetual: true, accentColor: "#F3BA2F", fallbackPrice: 451.63 },
  { symbol: "DOGEUSDT", base: "DOGE", quote: "USDT", name: "Dogecoin", binanceSpotSymbol: "DOGEUSDT", binanceFuturesSymbol: "DOGEUSDT", futuresPriceDivisor: 1, priceDecimals: 5, qtyDecimals: 0, maxLeverage: 75, maintenanceMarginRate: 0.006, makerFee: 0.0002, takerFee: 0.0004, isFutures: true, isPerpetual: true, accentColor: "#C2A633", fallbackPrice: 0.04813 },
  { symbol: "LINKUSDT", base: "LINK", quote: "USDT", name: "Chainlink", binanceSpotSymbol: "LINKUSDT", binanceFuturesSymbol: "LINKUSDT", futuresPriceDivisor: 1, priceDecimals: 3, qtyDecimals: 1, maxLeverage: 75, maintenanceMarginRate: 0.006, makerFee: 0.0002, takerFee: 0.0004, isFutures: true, isPerpetual: true, accentColor: "#2A5ADA", fallbackPrice: 7.233 },
  { symbol: "TRXUSDT", base: "TRX", quote: "USDT", name: "TRON", binanceSpotSymbol: "TRXUSDT", binanceFuturesSymbol: "TRXUSDT", futuresPriceDivisor: 1, priceDecimals: 5, qtyDecimals: 0, maxLeverage: 50, maintenanceMarginRate: 0.008, makerFee: 0.0002, takerFee: 0.0004, isFutures: true, isPerpetual: true, accentColor: "#EF0027", fallbackPrice: 0.27654 },
  { symbol: "ADAUSDT", base: "ADA", quote: "USDT", name: "Cardano", binanceSpotSymbol: "ADAUSDT", binanceFuturesSymbol: "ADAUSDT", futuresPriceDivisor: 1, priceDecimals: 4, qtyDecimals: 0, maxLeverage: 75, maintenanceMarginRate: 0.006, makerFee: 0.0002, takerFee: 0.0004, isFutures: true, isPerpetual: true, accentColor: "#0033AD", fallbackPrice: 0.1239 },
  { symbol: "LTCUSDT", base: "LTC", quote: "USDT", name: "Litecoin", binanceSpotSymbol: "LTCUSDT", binanceFuturesSymbol: "LTCUSDT", futuresPriceDivisor: 1, priceDecimals: 2, qtyDecimals: 2, maxLeverage: 75, maintenanceMarginRate: 0.006, makerFee: 0.0002, takerFee: 0.0004, isFutures: true, isPerpetual: true, accentColor: "#BFBBBB", fallbackPrice: 39.72 },
  { symbol: "FILUSDT", base: "FIL", quote: "USDT", name: "Filecoin", binanceSpotSymbol: "FILUSDT", binanceFuturesSymbol: "FILUSDT", futuresPriceDivisor: 1, priceDecimals: 4, qtyDecimals: 1, maxLeverage: 50, maintenanceMarginRate: 0.008, makerFee: 0.0002, takerFee: 0.0004, isFutures: true, isPerpetual: false, accentColor: "#0090FF", fallbackPrice: 0.4019 },
  { symbol: "BCHUSDT", base: "BCH", quote: "USDT", name: "Bitcoin Cash", binanceSpotSymbol: "BCHUSDT", binanceFuturesSymbol: "BCHUSDT", futuresPriceDivisor: 1, priceDecimals: 2, qtyDecimals: 3, maxLeverage: 75, maintenanceMarginRate: 0.006, makerFee: 0.0002, takerFee: 0.0004, isFutures: true, isPerpetual: true, accentColor: "#0AC18E", fallbackPrice: 187.02 },
  { symbol: "DOTUSDT", base: "DOT", quote: "USDT", name: "Polkadot", binanceSpotSymbol: "DOTUSDT", binanceFuturesSymbol: "DOTUSDT", futuresPriceDivisor: 1, priceDecimals: 4, qtyDecimals: 1, maxLeverage: 50, maintenanceMarginRate: 0.008, makerFee: 0.0002, takerFee: 0.0004, isFutures: true, isPerpetual: false, accentColor: "#E6007A", fallbackPrice: 0.5509 },
  { symbol: "ZECUSDT", base: "ZEC", quote: "USDT", name: "Zcash", binanceSpotSymbol: "ZECUSDT", binanceFuturesSymbol: "ZECUSDT", futuresPriceDivisor: 1, priceDecimals: 2, qtyDecimals: 2, maxLeverage: 50, maintenanceMarginRate: 0.01, makerFee: 0.0002, takerFee: 0.0004, isFutures: false, isPerpetual: true, accentColor: "#ECB244", fallbackPrice: 728.62 },
  { symbol: "DASHUSDT", base: "DASH", quote: "USDT", name: "Dash", binanceSpotSymbol: "DASHUSDT", binanceFuturesSymbol: "DASHUSDT", futuresPriceDivisor: 1, priceDecimals: 2, qtyDecimals: 2, maxLeverage: 50, maintenanceMarginRate: 0.01, makerFee: 0.0002, takerFee: 0.0004, isFutures: false, isPerpetual: true, accentColor: "#008CE7", fallbackPrice: 28.56 },
  { symbol: "SHIBUSDT", base: "SHIB", quote: "USDT", name: "Shiba Inu", binanceSpotSymbol: "SHIBUSDT", binanceFuturesSymbol: "1000SHIBUSDT", futuresPriceDivisor: 1000, priceDecimals: 8, qtyDecimals: 0, maxLeverage: 50, maintenanceMarginRate: 0.01, makerFee: 0.0002, takerFee: 0.0004, isFutures: false, isPerpetual: true, accentColor: "#FFA409", fallbackPrice: 0.00000326 },
  { symbol: "YFIUSDT", base: "YFI", quote: "USDT", name: "yearn.finance", binanceSpotSymbol: "YFIUSDT", binanceFuturesSymbol: "YFIUSDT", futuresPriceDivisor: 1, priceDecimals: 1, qtyDecimals: 3, maxLeverage: 50, maintenanceMarginRate: 0.01, makerFee: 0.0002, takerFee: 0.0004, isFutures: false, isPerpetual: true, accentColor: "#006AE3", fallbackPrice: 1402.0 },
];

export const PAIR_MAP = new Map(TRADING_PAIRS.map((p) => [p.symbol, p]));

export const FEE_SCHEDULE = {
  depositFeeRate: 0,
  convertFeeRate: 0,
  withdrawalFlatFeeUsdt: 1.0,
  withdrawalMinUsdt: 10.0,
  makerFeeRate: 0.0002,
  takerFeeRate: 0.0004,
};

export const REFERRAL_TIERS = [
  { level: "L1", name: "Initiate", minActiveReferrals: 0, feeRebatePct: 15, bonusNote: "15% share of invitee trading fees" },
  { level: "L2", name: "Associate", minActiveReferrals: 5, feeRebatePct: 20, bonusNote: "20% share of invitee trading fees" },
  { level: "L3", name: "Partner", minActiveReferrals: 15, feeRebatePct: 25, bonusNote: "25% share of invitee trading fees" },
];

export const CURRENCIES = {
  USD: { symbol: "$", rate: 1, label: "USD ($)" },
  INR: { symbol: "₹", rate: 84.5, label: "INR (₹)" },
  EUR: { symbol: "€", rate: 0.92, label: "EUR (€)" },
  GBP: { symbol: "£", rate: 0.79, label: "GBP (£)" },
} as const;

export type CurrencyCode = keyof typeof CURRENCIES;

export const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English", native: "English" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "pt", name: "Portuguese", native: "Português" },
  { code: "es", name: "Spanish", native: "Español" },
  { code: "ja", name: "Japanese", native: "日本語" },
  { code: "de", name: "German", native: "Deutsch" },
  { code: "fr", name: "French", native: "Français" },
  { code: "tr", name: "Turkish", native: "Türkçe" },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia" },
  { code: "ar", name: "Arabic", native: "العربية" },
  { code: "ru", name: "Russian", native: "Русский" },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]["code"];

export const TRANSLATIONS: Record<string, Record<string, string>> = {
  en: { home: "Home", markets: "Markets", futures: "Futures", perpetual: "Perpetual", assets: "Assets", deposit: "Deposit", withdraw: "Withdraw", convert: "Convert", totalBalance: "Total Portfolio Equity", searchPairs: "Search 17 pairs..." },
  hi: { home: "होम", markets: "बाज़ार", futures: "फ्यूचर्स", perpetual: "परपेचुअल", assets: "एसेट्स", deposit: "जमा", withdraw: "निकासी", convert: "कन्वर्ट", totalBalance: "कुल पोर्टफोलियो बैलेंस", searchPairs: "17 जोड़े खोजें..." },
  pt: { home: "Início", markets: "Mercados", futures: "Futuros", perpetual: "Perpétuo", assets: "Ativos", deposit: "Depositar", withdraw: "Sacar", convert: "Converter", totalBalance: "Saldo Total", searchPairs: "Buscar pares..." },
  es: { home: "Inicio", markets: "Mercados", futures: "Futuros", perpetual: "Perpetuo", assets: "Activos", deposit: "Depositar", withdraw: "Retirar", convert: "Convertir", totalBalance: "Patrimonio Total", searchPairs: "Buscar pares..." },
  ja: { home: "ホーム", markets: "市場", futures: "先物", perpetual: "無期限", assets: "資産", deposit: "入金", withdraw: "出金", convert: "振替", totalBalance: "総資産残高", searchPairs: "ペアを検索..." },
  de: { home: "Start", markets: "Märkte", futures: "Futures", perpetual: "Perpetual", assets: "Vermögen", deposit: "Einzahlen", withdraw: "Auszahlen", convert: "Tauschen", totalBalance: "Gesamtguthaben", searchPairs: "Paare suchen..." },
  fr: { home: "Accueil", markets: "Marchés", futures: "Futures", perpetual: "Perpétuel", assets: "Actifs", deposit: "Déposer", withdraw: "Retirer", convert: "Convertir", totalBalance: "Solde Total", searchPairs: "Rechercher..." },
  tr: { home: "Ana Sayfa", markets: "Piyasalar", futures: "Vadeli", perpetual: "Sürekli", assets: "Varlıklar", deposit: "Yatır", withdraw: "Çek", convert: "Dönüştür", totalBalance: "Toplam Bakiye", searchPairs: "Çift ara..." },
  id: { home: "Beranda", markets: "Pasar", futures: "Futures", perpetual: "Perpetual", assets: "Aset", deposit: "Setor", withdraw: "Tarik", convert: "Konversi", totalBalance: "Total Ekuitas", searchPairs: "Cari pasangan..." },
  ar: { home: "الرئيسية", markets: "الأسواق", futures: "العقود الآجلة", perpetual: "الدائمة", assets: "الأصول", deposit: "إيداع", withdraw: "سحب", convert: "تحويل", totalBalance: "إجمالي الرصيد", searchPairs: "ابحث عن الأزواج..." },
  ru: { home: "Главная", markets: "Рынки", futures: "Фьючерсы", perpetual: "Бессрочные", assets: "Активы", deposit: "Депозит", withdraw: "Вывод", convert: "Перевод", totalBalance: "Общий баланс", searchPairs: "Поиск пар..." },
};

export const FAQ_ITEMS = [
  { q: "What is RM Wealth?", a: "RM Wealth is a transparent, real-time crypto derivatives and paper-trading execution platform powered by synchronized live exchange market data and an immutable double-entry ledger." },
  { q: "Where do market prices, charts, and order books come from?", a: "All prices, 24h changes, candlesticks, funding rates, and order book depth streams originate from a single authoritative Binance Spot & Futures WebSocket pub/sub gateway so every screen stays 100% synchronized." },
  { q: "Is this live real-money custody or paper trading?", a: "RM Wealth currently operates in Paper-Trading & Simulation MVP mode with live real-world market prices. Balances represent simulated USDT so you can test strategies with zero custody risk." },
  { q: "How does the Spot, Futures, and Perpetual wallet split work?", a: "Your Spot wallet holds available funds and handles deposits/withdrawals. Use the instant zero-fee Convert screen to move USDT between Spot, Futures, and Perpetual margin wallets." },
  { q: "What are the trading, deposit, and withdrawal fees?", a: "Maker orders pay 0.02%, Taker orders pay 0.04%, internal Convert transfers are 0%, Deposits are 0%, and simulated BEP20 Withdrawals carry a flat 1.00 USDT network fee—never hidden percentage traps." },
  { q: "Can my account ever be frozen while a withdrawal is pending?", a: "No. RM Wealth never freezes user accounts on withdrawal requests. Only the requested withdrawal amount is moved from available balance to locked balance until processed or refunded." },
  { q: "How does leverage and liquidation math work?", a: "Required initial margin equals (Position Size × Entry Price) ÷ Leverage. If unrealized losses bring your margin ratio down to the pair's Maintenance Margin Rate (0.4%–1.0%), the risk engine triggers automatic liquidation." },
  { q: "What order types are supported?", a: "RM Wealth supports Market (instant execution), Limit (auto-fills when live market price reaches your price), Stop-Limit (triggers at stop price), and attached Take-Profit / Stop-Loss orders." },
  { q: "How does the double-entry ledger guarantee accuracy?", a: "Every credit, debit, margin lock, trade PnL, convert, deposit, and withdrawal writes an append-only row with balance_before and balance_after inside an ACID database transaction. Admins can run real-time reconciliation anytime." },
  { q: "Why does Advanced KYC reject identical document numbers?", a: "Unlike unvalidated forms, RM Wealth strictly enforces unique document numbers between Driving Licence and Passport, checks BEP20 address formats (0x + 40 hex chars), and queues submissions for review." },
  { q: "How do referrals and tier levels work?", a: "Share your UID link (/Register?c=UID). Referrers earn a transparent percentage rebate (15%–25%) strictly from actual trading fees paid by referred traders—never from new deposits." },
  { q: "Are the Compounding Simulator projections guaranteed returns?", a: "No. The Compounding Simulator is an educational mathematical calculator illustrating theoretical growth curves under user-chosen hypothetical rates. Crypto derivatives carry substantial risk of loss." },
  { q: "How does RM Wealth handle heavy traffic spikes?", a: "One shared upstream market gateway fans out price frames to thousands of WebSocket clients in O(1) upstream requests, backed by sliding-window rate limits, TTL ring caches, WAL-mode SQLite / PostgreSQL pooling, and Redis pub/sub." },
  { q: "How do I create an account?", a: "Visit /Register, enter your details and optional invite code, verify the 6-digit OTP (displayed in the demo inbox banner), and set a strong password." },
  { q: "How do I reset a forgotten password?", a: "Go to /ForgotPassword, enter your registered email, verify the 6-digit OTP (valid 10 minutes), and set a new salted bcrypt password." },
  { q: "Which network is used for USDT deposits and withdrawals?", a: "USDT transfers simulate BNB Smart Chain (BEP20) 0x addresses. Always verify destination addresses in Basic Verification before requesting a withdrawal." },
  { q: "How are deposit orders tracked?", a: "Each deposit request creates a unique DEP_ order code, Payment ID, and BEP20 destination address visible in /DepositOrderRecord." },
  { q: "How long do simulated withdrawals take?", a: "Requests move cleanly through REQUESTED -> VERIFIED -> PAID (or REFUNDED back to your wallet in full) via the Admin/Operations Console." },
  { q: "How do I contact support?", a: "Submit a categorized, priority-tagged ticket on /MembersComplain and view replies directly in your ticket list." },
  { q: "Which currencies and languages are supported?", a: "RM Wealth supports 11 interface languages (English, Hindi, Portuguese, Spanish, Japanese, German, French, Turkish, Indonesian, Arabic, Russian) and 4 display currencies (USD, INR, EUR, GBP)." },
];

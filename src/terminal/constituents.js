// Preview-only copy of the server's index constituents (src/lib/terminal/universe.js), used by the sample data.
// [symbol, name, sector, approximate market cap in US$ bn]; sizes only set the heat-map tile size.
const parse = (s, suffix = '') => s.trim().split(/\s+(?=[A-Z0-9&.-]+\|[^|]+\|[^|]+\|\d)/).map((x) => { const [sym, n, sec, cap] = x.split('|'); return [`${sym}${suffix}`, n, sec, +cap]; });
export const US_STOCKS = parse(`AAPL|Apple|Technology|3500 MSFT|Microsoft|Technology|3800 NVDA|Nvidia|Technology|4300 AMZN|Amazon|Consumer discretionary|2400 GOOGL|Alphabet|Communication|2900
META|Meta|Communication|1800 AVGO|Broadcom|Technology|1600 TSLA|Tesla|Consumer discretionary|1400 BRK-B|Berkshire Hathaway|Financials|1050 JPM|JPMorgan|Financials|850
LLY|Eli Lilly|Healthcare|800 V|Visa|Financials|650 UNH|UnitedHealth|Healthcare|300 XOM|Exxon Mobil|Energy|470 MA|Mastercard|Financials|520 COST|Costco|Consumer staples|410
HD|Home Depot|Consumer discretionary|380 PG|Procter & Gamble|Consumer staples|360 JNJ|Johnson & Johnson|Healthcare|450 WMT|Walmart|Consumer staples|820 NFLX|Netflix|Communication|480
ABBV|AbbVie|Healthcare|400 BAC|Bank of America|Financials|380 CRM|Salesforce|Technology|230 ORCL|Oracle|Technology|650 CVX|Chevron|Energy|300 KO|Coca-Cola|Consumer staples|300
MRK|Merck|Healthcare|220 AMD|AMD|Technology|380 PEP|PepsiCo|Consumer staples|200 TMO|Thermo Fisher|Healthcare|200 LIN|Linde|Materials|215 ADBE|Adobe|Technology|150
ACN|Accenture|Technology|160 MCD|McDonald's|Consumer discretionary|215 CSCO|Cisco|Technology|275 ABT|Abbott|Healthcare|230 WFC|Wells Fargo|Financials|270 IBM|IBM|Technology|270
GE|GE Aerospace|Industrials|300 DHR|Danaher|Healthcare|150 PM|Philip Morris|Consumer staples|250 TXN|Texas Instruments|Technology|165 QCOM|Qualcomm|Technology|180
CAT|Caterpillar|Industrials|250 INTU|Intuit|Technology|185 NOW|ServiceNow|Technology|190 VZ|Verizon|Communication|175 AMGN|Amgen|Healthcare|160 ISRG|Intuitive Surgical|Healthcare|170
DIS|Disney|Communication|200 GS|Goldman Sachs|Financials|240 CMCSA|Comcast|Communication|120 PFE|Pfizer|Healthcare|140 SPGI|S&P Global|Financials|160 AXP|American Express|Financials|230
UBER|Uber|Industrials|200 RTX|RTX|Industrials|220 NEE|NextEra Energy|Utilities|150 T|AT&T|Communication|200 LOW|Lowe's|Consumer discretionary|140 BKNG|Booking|Consumer discretionary|170
HON|Honeywell|Industrials|135 UNP|Union Pacific|Industrials|135 AMAT|Applied Materials|Technology|150 PGR|Progressive|Financials|140 MS|Morgan Stanley|Financials|230
BLK|BlackRock|Financials|170 COP|ConocoPhillips|Energy|115 ETN|Eaton|Industrials|140 SYK|Stryker|Healthcare|145 ELV|Elevance Health|Healthcare|75 SCHW|Charles Schwab|Financials|170
BSX|Boston Scientific|Healthcare|150 C|Citigroup|Financials|180 LMT|Lockheed Martin|Industrials|110 ADP|ADP|Industrials|120 VRTX|Vertex|Healthcare|110 MDT|Medtronic|Healthcare|120
PLD|Prologis|Real estate|105 MU|Micron|Technology|180 DE|Deere|Industrials|130 CB|Chubb|Financials|110 ADI|Analog Devices|Technology|115 LRCX|Lam Research|Technology|170
PANW|Palo Alto Networks|Technology|130 REGN|Regeneron|Healthcare|65 MRSH|Marsh|Financials|100 KLAC|KLA|Technology|130 SBUX|Starbucks|Consumer discretionary|95
BX|Blackstone|Financials|200 GILD|Gilead|Healthcare|145 BMY|Bristol-Myers Squibb|Healthcare|95 SO|Southern Co|Utilities|100 MO|Altria|Consumer staples|100 ICE|Intercontinental Exchange|Financials|95
CI|Cigna|Healthcare|80 TMUS|T-Mobile|Communication|260
CRWD|CrowdStrike|Technology|110 ANET|Arista Networks|Technology|160 SNPS|Synopsys|Technology|80 CDNS|Cadence|Technology|90 MRVL|Marvell|Technology|70
FTNT|Fortinet|Technology|65 APH|Amphenol|Technology|150 MSI|Motorola Solutions|Technology|70 ADSK|Autodesk|Technology|65 WDAY|Workday|Technology|60 PLTR|Palantir|Technology|400
DELL|Dell|Technology|90 INTC|Intel|Technology|170 SNOW|Snowflake|Technology|75 DDOG|Datadog|Technology|50 NXPI|NXP Semiconductors|Technology|55 MCHP|Microchip|Technology|35
ON|ON Semiconductor|Technology|22 HPQ|HP Inc|Technology|25 HPE|HPE|Technology|30 ROP|Roper|Technology|50 CTSH|Cognizant|Technology|35 GLW|Corning|Technology|70
TEL|TE Connectivity|Technology|65 APP|AppLovin|Technology|200 MPWR|Monolithic Power|Technology|45 WDC|Western Digital|Technology|50 STX|Seagate|Technology|55
CHTR|Charter|Communication|45 EA|Electronic Arts|Communication|50 TTWO|Take-Two|Communication|45 WBD|Warner Bros Discovery|Communication|60
NKE|Nike|Consumer discretionary|95 TJX|TJX|Consumer discretionary|160 ORLY|O'Reilly|Consumer discretionary|80 AZO|AutoZone|Consumer discretionary|65 CMG|Chipotle|Consumer discretionary|50
MAR|Marriott|Consumer discretionary|75 HLT|Hilton|Consumer discretionary|65 GM|General Motors|Consumer discretionary|65 F|Ford|Consumer discretionary|50 ABNB|Airbnb|Consumer discretionary|80
ROST|Ross Stores|Consumer discretionary|55 DASH|DoorDash|Consumer discretionary|100 LULU|Lululemon|Consumer discretionary|20 YUM|Yum Brands|Consumer discretionary|40
RCL|Royal Caribbean|Consumer discretionary|80 DHI|D.R. Horton|Consumer discretionary|50 LEN|Lennar|Consumer discretionary|30
MDLZ|Mondelez|Consumer staples|75 CL|Colgate-Palmolive|Consumer staples|65 KMB|Kimberly-Clark|Consumer staples|40 TGT|Target|Consumer staples|45 KR|Kroger|Consumer staples|45
GIS|General Mills|Consumer staples|27 KHC|Kraft Heinz|Consumer staples|30 STZ|Constellation Brands|Consumer staples|25 MNST|Monster Beverage|Consumer staples|65 KDP|Keurig Dr Pepper|Consumer staples|40
HSY|Hershey|Consumer staples|37 SYY|Sysco|Consumer staples|37 ADM|ADM|Consumer staples|28
EOG|EOG Resources|Energy|60 SLB|SLB|Energy|55 PSX|Phillips 66|Energy|55 MPC|Marathon Petroleum|Energy|55 VLO|Valero|Energy|50 OXY|Occidental|Energy|42 WMB|Williams|Energy|72
KMI|Kinder Morgan|Energy|60 OKE|ONEOK|Energy|45 HAL|Halliburton|Energy|22
PNC|PNC|Financials|75 USB|US Bancorp|Financials|75 TFC|Truist|Financials|58 COF|Capital One|Financials|140 AIG|AIG|Financials|45 MET|MetLife|Financials|53 PRU|Prudential|Financials|37
AON|Aon|Financials|78 AJG|Arthur J. Gallagher|Financials|65 CME|CME Group|Financials|100 MCO|Moody's|Financials|88 MSCI|MSCI|Financials|43 TRV|Travelers|Financials|60 ALL|Allstate|Financials|52
PYPL|PayPal|Financials|65 KKR|KKR|Financials|110 APO|Apollo|Financials|75 COIN|Coinbase|Financials|80 HOOD|Robinhood|Financials|100
CVS|CVS Health|Healthcare|100 HCA|HCA Healthcare|Healthcare|100 ZTS|Zoetis|Healthcare|55 MCK|McKesson|Healthcare|100 COR|Cencora|Healthcare|60 BDX|Becton Dickinson|Healthcare|55
EW|Edwards Lifesciences|Healthcare|48 IDXX|IDEXX|Healthcare|55 DXCM|Dexcom|Healthcare|28 HUM|Humana|Healthcare|30 IQV|IQVIA|Healthcare|38 A|Agilent|Healthcare|42 BIIB|Biogen|Healthcare|25
BA|Boeing|Industrials|160 UPS|UPS|Industrials|80 FDX|FedEx|Industrials|65 NOC|Northrop Grumman|Industrials|85 GD|General Dynamics|Industrials|90 MMM|3M|Industrials|85 WM|Waste Management|Industrials|88
ITW|Illinois Tool Works|Industrials|74 EMR|Emerson|Industrials|75 CSX|CSX|Industrials|68 NSC|Norfolk Southern|Industrials|65 PH|Parker-Hannifin|Industrials|95 TT|Trane|Industrials|95 CTAS|Cintas|Industrials|80
GEV|GE Vernova|Industrials|170 PWR|Quanta Services|Industrials|65 CARR|Carrier|Industrials|50 JCI|Johnson Controls|Industrials|75 LHX|L3Harris|Industrials|55 URI|United Rentals|Industrials|55
PCAR|Paccar|Industrials|55 RSG|Republic Services|Industrials|70 AXON|Axon|Industrials|50 HWM|Howmet|Industrials|85 TDG|TransDigm|Industrials|80
SHW|Sherwin-Williams|Materials|85 APD|Air Products|Materials|60 ECL|Ecolab|Materials|75 FCX|Freeport-McMoRan|Materials|65 NEM|Newmont|Materials|95 NUE|Nucor|Materials|35 VMC|Vulcan Materials|Materials|38 MLM|Martin Marietta|Materials|37
AMT|American Tower|Real estate|85 EQIX|Equinix|Real estate|75 WELL|Welltower|Real estate|120 SPG|Simon Property|Real estate|60 PSA|Public Storage|Real estate|50 O|Realty Income|Real estate|52 CCI|Crown Castle|Real estate|42 DLR|Digital Realty|Real estate|58
DUK|Duke Energy|Utilities|95 SRE|Sempra|Utilities|58 AEP|AEP|Utilities|62 D|Dominion|Utilities|50 EXC|Exelon|Utilities|45 CEG|Constellation Energy|Utilities|110 VST|Vistra|Utilities|65 PCG|PG&E|Utilities|35 XEL|Xcel Energy|Utilities|45`);
export const IN_STOCKS = parse(`RELIANCE|Reliance Industries|Energy|230 HDFCBANK|HDFC Bank|Financials|175 ICICIBANK|ICICI Bank|Financials|115 INFY|Infosys|IT|75 TCS|TCS|IT|130
BHARTIARTL|Bharti Airtel|Telecom|140 ITC|ITC|FMCG|60 LT|Larsen & Toubro|Capital goods|60 SBIN|State Bank of India|Financials|90 AXISBANK|Axis Bank|Financials|40
KOTAKBANK|Kotak Mahindra Bank|Financials|50 HINDUNILVR|Hindustan Unilever|FMCG|65 BAJFINANCE|Bajaj Finance|Financials|70 M&M|Mahindra & Mahindra|Auto|50 SUNPHARMA|Sun Pharma|Pharma|45
MARUTI|Maruti Suzuki|Auto|55 HCLTECH|HCL Tech|IT|50 NTPC|NTPC|Power|40 TMPV|Tata Motors PV|Auto|17 TMCV|Tata Motors CV|Auto|14 POWERGRID|Power Grid|Power|33 ULTRACEMCO|UltraTech Cement|Materials|42
TITAN|Titan|Consumer|38 ASIANPAINT|Asian Paints|Materials|28 BAJAJFINSV|Bajaj Finserv|Financials|38 NESTLEIND|Nestle India|FMCG|28 ONGC|ONGC|Energy|37 ADANIENT|Adani Enterprises|Metals & mining|33
ADANIPORTS|Adani Ports|Capital goods|35 JSWSTEEL|JSW Steel|Metals & mining|30 TATASTEEL|Tata Steel|Metals & mining|24 COALINDIA|Coal India|Energy|28 WIPRO|Wipro|IT|32 TECHM|Tech Mahindra|IT|18
GRASIM|Grasim|Materials|22 HINDALCO|Hindalco|Metals & mining|18 CIPLA|Cipla|Pharma|14 DRREDDY|Dr Reddy's|Pharma|13 BRITANNIA|Britannia|FMCG|15 EICHERMOT|Eicher Motors|Auto|19
HEROMOTOCO|Hero MotoCorp|Auto|11 BAJAJ-AUTO|Bajaj Auto|Auto|28 APOLLOHOSP|Apollo Hospitals|Pharma|12 TATACONSUM|Tata Consumer|FMCG|13 SBILIFE|SBI Life|Financials|21 HDFCLIFE|HDFC Life|Financials|18
INDUSINDBK|IndusInd Bank|Financials|8 SHRIRAMFIN|Shriram Finance|Financials|14 BEL|Bharat Electronics|Capital goods|32 TRENT|Trent|Consumer|22 ETERNAL|Eternal (Zomato)|Consumer|32
DMART|Avenue Supermarts|Consumer|30 PIDILITIND|Pidilite|Materials|17 SIEMENS|Siemens India|Capital goods|13 HAVELLS|Havells|Consumer|11 DABUR|Dabur|FMCG|10 GODREJCP|Godrej Consumer|FMCG|13
DLF|DLF|Realty|21 VEDL|Vedanta|Metals & mining|22 IOC|Indian Oil|Energy|24 BPCL|BPCL|Energy|16 GAIL|GAIL|Energy|13 HAL|Hindustan Aeronautics|Capital goods|35 BANKBARODA|Bank of Baroda|Financials|15
PNB|Punjab National Bank|Financials|15 CANBK|Canara Bank|Financials|12 LICI|LIC|Financials|65 CHOLAFIN|Cholamandalam Finance|Financials|15 ICICIGI|ICICI Lombard|Financials|11 ICICIPRULI|ICICI Pru Life|Financials|10
AMBUJACEM|Ambuja Cements|Materials|15 SHREECEM|Shree Cement|Materials|12 TATAPOWER|Tata Power|Power|15 ADANIGREEN|Adani Green|Power|18 ADANIPOWER|Adani Power|Power|25 JINDALSTEL|Jindal Steel|Metals & mining|12
TVSMOTOR|TVS Motor|Auto|19 LTIM|LTIMindtree|IT|19 NAUKRI|Info Edge|Consumer|11 INDIGO|InterGlobe Aviation|Consumer|25 ZYDUSLIFE|Zydus Lifesciences|Pharma|11 DIVISLAB|Divi's Labs|Pharma|20
TORNTPHARM|Torrent Pharma|Pharma|13 LODHA|Lodha (Macrotech)|Realty|14 IRFC|IRFC|Financials|20 PFC|Power Finance Corp|Financials|16 RECLTD|REC|Financials|13 MOTHERSON|Samvardhana Motherson|Auto|13
BOSCHLTD|Bosch India|Auto|12 HDFCAMC|HDFC AMC|Financials|13 JIOFIN|Jio Financial|Financials|23 UNITDSPR|United Spirits|FMCG|12 COLPAL|Colgate India|FMCG|7 MARICO|Marico|FMCG|11
BERGEPAINT|Berger Paints|Materials|7 POLYCAB|Polycab|Capital goods|12 PERSISTENT|Persistent Systems|IT|11 COFORGE|Coforge|IT|7 MAXHEALTH|Max Healthcare|Pharma|13 BHEL|BHEL|Capital goods|10
HINDZINC|Hindustan Zinc|Metals & mining|23 VBL|Varun Beverages|FMCG|20 CGPOWER|CG Power|Capital goods|12 SOLARINDS|Solar Industries|Capital goods|14 DIXON|Dixon Technologies|Consumer|11`, '.NS');

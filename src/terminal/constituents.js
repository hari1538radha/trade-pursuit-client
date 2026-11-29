// Preview-only copy of the server's index constituents (src/lib/terminal/universe.js), used by the sample data.
// [symbol, name, sector, approximate market cap in US$ bn]; sizes only set the heat-map tile size.
const parse = (s, suffix = '') => s.trim().split(/\s+(?=[A-Z0-9&-]+\|)/).map((x) => { const [sym, n, sec, cap] = x.split('|'); return [`${sym}${suffix}`, n, sec, +cap]; });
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
PANW|Palo Alto Networks|Technology|130 REGN|Regeneron|Healthcare|65 MMC|Marsh McLennan|Financials|100 KLAC|KLA|Technology|130 SBUX|Starbucks|Consumer discretionary|95
BX|Blackstone|Financials|200 GILD|Gilead|Healthcare|145 BMY|Bristol-Myers Squibb|Healthcare|95 SO|Southern Co|Utilities|100 MO|Altria|Consumer staples|100 ICE|Intercontinental Exchange|Financials|95
CI|Cigna|Healthcare|80 TMUS|T-Mobile|Communication|260`);
export const IN_STOCKS = parse(`RELIANCE|Reliance Industries|Energy|230 HDFCBANK|HDFC Bank|Financials|175 ICICIBANK|ICICI Bank|Financials|115 INFY|Infosys|IT|75 TCS|TCS|IT|130
BHARTIARTL|Bharti Airtel|Telecom|140 ITC|ITC|FMCG|60 LT|Larsen & Toubro|Capital goods|60 SBIN|State Bank of India|Financials|90 AXISBANK|Axis Bank|Financials|40
KOTAKBANK|Kotak Mahindra Bank|Financials|50 HINDUNILVR|Hindustan Unilever|FMCG|65 BAJFINANCE|Bajaj Finance|Financials|70 M&M|Mahindra & Mahindra|Auto|50 SUNPHARMA|Sun Pharma|Pharma|45
MARUTI|Maruti Suzuki|Auto|55 HCLTECH|HCL Tech|IT|50 NTPC|NTPC|Power|40 TATAMOTORS|Tata Motors|Auto|30 POWERGRID|Power Grid|Power|33 ULTRACEMCO|UltraTech Cement|Materials|42
TITAN|Titan|Consumer|38 ASIANPAINT|Asian Paints|Materials|28 BAJAJFINSV|Bajaj Finserv|Financials|38 NESTLEIND|Nestle India|FMCG|28 ONGC|ONGC|Energy|37 ADANIENT|Adani Enterprises|Metals & mining|33
ADANIPORTS|Adani Ports|Capital goods|35 JSWSTEEL|JSW Steel|Metals & mining|30 TATASTEEL|Tata Steel|Metals & mining|24 COALINDIA|Coal India|Energy|28 WIPRO|Wipro|IT|32 TECHM|Tech Mahindra|IT|18
GRASIM|Grasim|Materials|22 HINDALCO|Hindalco|Metals & mining|18 CIPLA|Cipla|Pharma|14 DRREDDY|Dr Reddy's|Pharma|13 BRITANNIA|Britannia|FMCG|15 EICHERMOT|Eicher Motors|Auto|19
HEROMOTOCO|Hero MotoCorp|Auto|11 BAJAJ-AUTO|Bajaj Auto|Auto|28 APOLLOHOSP|Apollo Hospitals|Pharma|12 TATACONSUM|Tata Consumer|FMCG|13 SBILIFE|SBI Life|Financials|21 HDFCLIFE|HDFC Life|Financials|18
INDUSINDBK|IndusInd Bank|Financials|8 SHRIRAMFIN|Shriram Finance|Financials|14 BEL|Bharat Electronics|Capital goods|32 TRENT|Trent|Consumer|22 ETERNAL|Eternal (Zomato)|Consumer|32`, '.NS');

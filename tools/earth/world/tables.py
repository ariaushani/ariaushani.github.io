# The countries of the game, from general knowledge (IMF and UN figures for about 2025, rounded).
# code|iso2|name|adjective|people M|GDP $B|arms 0-100|cities: the capital or seat of government first. "Shown=Name in Natural Earth" or "Shown@lat,lon,people M".
MAJORS = '''
USA|us|United States|American|347|30500|100|Washington=Washington, D.C.;New York;Boston;Atlanta;Miami;Chicago;Minneapolis;Dallas;Houston;Denver;Phoenix;Los Angeles;San Francisco;Seattle;Billings;Anchorage;Honolulu;New Orleans;San Juan@18.4,-66.05,2.4
CHN|cn|China|Chinese|1416|19200|90|Beijing;Shanghai;Guangzhou;Hong Kong@22.4,114.15,7.4;Chongqing;Chengdu;Wuhan;Xi’an=Xian;Shenyang;Harbin;Qingdao;Xiamen;Kunming;Lanzhou;Ürümqi=Urumqi;Kashgar;Lhasa
RUS|ru|Russia|Russian|144|2080|84|Moscow;St Petersburg=St. Petersburg;Kaliningrad;Murmansk;Novorossiysk@44.72,37.77,.4;Makhachkala;Kazan;Yekaterinburg;Surgut;Novosibirsk;Norilsk;Krasnoyarsk;Irkutsk;Yakutsk;Khabarovsk;Vladivostok;Magadan;Yuzhno-Sakhalinsk=Yuzhno Sakhalinsk;Petropavlovsk=Petropavlovsk Kamchatskiy;Anadyr
IND|in|India|Indian|1464|4190|68|New Delhi;Mumbai;Kolkata;Chennai;Bengaluru;Hyderabad;Ahmedabad;Nagpur;Patna;Guwahati;Jammu;Visakhapatnam=Vishakhapatnam;Port Blair
JPN|jp|Japan|Japanese|123|4190|52|Tokyo;Osaka;Fukuoka;Sapporo;Sendai;Hiroshima;Naha
DEU|de|Germany|German|84|4750|45|Berlin;Hamburg;Munich;Frankfurt
GBR|gb|United Kingdom|British|69.5|3840|54|London;Manchester;Glasgow;Belfast;Aberdeen;Stanley@-51.72,-57.95,.004
FRA|fr|France|French|68.6|3210|56|Paris;Lyon;Marseille;Bordeaux;Brest;Cayenne;Nouméa@-22.2,166.45,.18
ITA|it|Italy|Italian|59|2420|44|Rome;Milan;Naples;Palermo;Cagliari
BRA|br|Brazil|Brazilian|213|2130|38|Brasília;São Paulo;Rio de Janeiro;Salvador;Recife;Fortaleza;Belém;Manaus;Porto Alegre;Cuiabá;Porto Velho
CAN|ca|Canada|Canadian|41.6|2230|30|Ottawa;Toronto;Montréal;Halifax;St John’s=St. John's;Winnipeg;Edmonton;Vancouver;Whitehorse;Yellowknife;Iqaluit;Churchill
KOR|kr|South Korea|South Korean|51.7|1790|56|Seoul;Busan;Gwangju
AUS|au|Australia|Australian|27.4|1770|36|Canberra;Sydney;Melbourne;Brisbane;Perth;Adelaide;Darwin;Cairns;Alice Springs;Port Hedland
MEX|mx|Mexico|Mexican|131|1690|24|Mexico City;Guadalajara;Monterrey;Tijuana;Ciudad Juárez;Culiacán;Mérida;Veracruz
IDN|id|Indonesia|Indonesian|286|1430|38|Jakarta;Surabaya;Medan;Palembang;Balikpapan;Makassar;Manado;Jayapura;Sorong;Kupang
SAU|sa|Saudi Arabia|Saudi|35|1080|40|Riyadh;Jeddah;Dammam@26.55,49.95,1.4;Tabuk;Abha
TUR|tr|Türkiye|Turkish|86|1440|54|Ankara;Istanbul;İzmir=Izmir;Adana;Diyarbakır=Diyarbakir;Trabzon
IRN|ir|Iran|Iranian|92|400|44|Tehran;Mashhad;Isfahan=Esfahan;Shiraz;Tabriz;Ahvaz;Bandar Abbas=Bandar-e-Abbas;Zahedan
ISR|il|Israel|Israeli|9.6|580|50|Tel Aviv=Tel Aviv-Yafo;Haifa;Beersheba@31.0,34.8,.4
EGY|eg|Egypt|Egyptian|108|350|45|Cairo;Alexandria;Suez;Aswan;Mersa Matruh@31.3,27.24,.25
ZAF|za|South Africa|South African|63.5|410|28|Pretoria@-25.85,28.15,9.6;Cape Town;Durban;Gqeberha=Port Elizabeth;Bloemfontein
NGA|ng|Nigeria|Nigerian|233|250|28|Abuja;Lagos;Kano;Port Harcourt;Maiduguri
PAK|pk|Pakistan|Pakistani|251|375|50|Islamabad;Karachi;Lahore;Multan;Quetta;Gwadar
UKR|ua|Ukraine|Ukrainian|38|205|50|Kyiv;Kharkiv;Odesa=Odessa;Dnipro=Dnipropetrovsk;Lviv;Donetsk;Sevastopol@44.6,33.55,.55
ARG|ar|Argentina|Argentine|46|680|26|Buenos Aires;Córdoba;Mendoza;Salta;Bahía Blanca=Bahia Blanca;Comodoro Rivadavia;Ushuaia
PRK|kp|North Korea|North Korean|26.5|30|46|Pyongyang;Hamhung;Chongjin
'''
MINORS = '''
ESP|es|Spain|Spanish|48|1800|36|Madrid;Barcelona;Seville;Las Palmas
POL|pl|Poland|Polish|38|980|42|Warsaw;Gdańsk=Gdansk
NLD|nl|Netherlands|Dutch|18.3|1270|24|Amsterdam@52.45,4.95,1.1
BEL|be|Belgium|Belgian|11.8|680|16|Brussels
LUX|lu|Luxembourg|Luxembourgish|.68|97|3|Luxembourg
CHE|ch|Switzerland|Swiss|9|950|20|Bern
AUT|at|Austria|Austrian|9.2|535|14|Vienna
CZE|cz|Czechia|Czech|10.9|360|19|Prague
SVK|sk|Slovakia|Slovak|5.4|147|13|Bratislava
HUN|hu|Hungary|Hungarian|9.6|237|17|Budapest
SVN|si|Slovenia|Slovenian|2.1|75|7|Ljubljana
HRV|hr|Croatia|Croatian|3.9|98|14|Zagreb
BIH|ba|Bosnia and Herzegovina|Bosnian|3.1|31|6|Sarajevo
SRB|rs|Serbia|Serbian|6.6|93|20|Belgrade
MNE|me|Montenegro|Montenegrin|.62|8.6|4|Podgorica
KOS|xk|Kosovo|Kosovar|1.7|12|4|Pristina
ALB|al|Albania|Albanian|2.7|28|6|Tirana
MKD|mk|North Macedonia|Macedonian|1.8|18|5|Skopje
GRC|gr|Greece|Greek|10.3|267|36|Athens;Thessaloniki
BGR|bg|Bulgaria|Bulgarian|6.7|117|17|Sofia
ROU|ro|Romania|Romanian|19|403|26|Bucharest;Constanța=Constanta
MDA|md|Moldova|Moldovan|2.4|19|4|Chișinău=Chisinau
BLR|by|Belarus|Belarusian|9.1|72|26|Minsk
LTU|lt|Lithuania|Lithuanian|2.9|90|11|Vilnius
LVA|lv|Latvia|Latvian|1.8|45|9|Riga
EST|ee|Estonia|Estonian|1.35|45|9|Tallinn
FIN|fi|Finland|Finnish|5.6|304|28|Helsinki;Oulu
SWE|se|Sweden|Swedish|10.6|620|32|Stockholm;Luleå
NOR|no|Norway|Norwegian|5.6|505|25|Oslo;Bergen;Trondheim;Tromsø;Longyearbyen@78.2,15.6,.003
DNK|dk|Denmark|Danish|6|450|21|Copenhagen@55.68,12.5,1.35;Nuuk@64.18,-51.6,.02
ISL|is|Iceland|Icelandic|.4|35|2|Reykjavík
IRL|ie|Ireland|Irish|5.4|599|6|Dublin
PRT|pt|Portugal|Portuguese|10.6|321|20|Lisbon
MLT|mt|Malta|Maltese|.56|26|2|Valletta
CYP|cy|Cyprus|Cypriot|1.35|38|7|Nicosia
GEO|ge|Georgia|Georgian|3.7|35|8|Tbilisi;Batumi
ARM|am|Armenia|Armenian|3|26|13|Yerevan
AZE|az|Azerbaijan|Azerbaijani|10.4|79|25|Baku
KAZ|kz|Kazakhstan|Kazakh|20.7|300|22|Astana;Almaty;Aktau@43.65,51.2,.2;Oskemen
UZB|uz|Uzbekistan|Uzbek|37|132|21|Tashkent
TKM|tm|Turkmenistan|Turkmen|7.6|72|13|Ashgabat;Turkmenbashi=Turkmenbasy
KGZ|kg|Kyrgyzstan|Kyrgyz|7.3|19.9|9|Bishkek
TJK|tj|Tajikistan|Tajik|10.7|15|8|Dushanbe
AFG|af|Afghanistan|Afghan|43|17|14|Kabul;Kandahar
MNG|mn|Mongolia|Mongolian|3.5|26|8|Ulaanbaatar;Khovd@48.0,91.64,.03
TWN|tw|Taiwan|Taiwanese|23.3|805|44|Taipei;Kaohsiung
VNM|vn|Vietnam|Vietnamese|101|476|40|Hanoi;Ho Chi Minh City
THA|th|Thailand|Thai|71.6|546|32|Bangkok;Hat Yai
MMR|mm|Myanmar|Burmese|55|65|26|Naypyidaw;Yangon=Rangoon
LAO|la|Laos|Lao|7.9|17|7|Vientiane
KHM|kh|Cambodia|Cambodian|17.8|49|11|Phnom Penh
MYS|my|Malaysia|Malaysian|35.6|445|24|Kuala Lumpur;Kuching
SGP|sg|Singapore|Singaporean|5.9|565|32|Singapore
BRN|bn|Brunei|Bruneian|.47|16|3|Bandar Seri Begawan
PHL|ph|Philippines|Philippine|116|497|24|Manila;Cebu;Davao
TLS|tl|Timor-Leste|Timorese|1.4|2.1|2|Dili
PNG|pg|Papua New Guinea|Papua New Guinean|10.7|32|3|Port Moresby
FJI|fj|Fiji|Fijian|.93|6.3|2|Suva
NZL|nz|New Zealand|New Zealand|5.3|248|12|Wellington;Auckland;Christchurch
BGD|bd|Bangladesh|Bangladeshi|175|467|29|Dhaka;Chattogram@22.35,91.83,5.3
LKA|lk|Sri Lanka|Sri Lankan|23|99|16|Colombo
NPL|np|Nepal|Nepali|29.6|46|10|Kathmandu
BTN|bt|Bhutan|Bhutanese|.8|3.4|2|Thimphu
IRQ|iq|Iraq|Iraqi|47|258|26|Baghdad;Basra;Mosul
SYR|sy|Syria|Syrian|25.6|25|14|Damascus;Aleppo
LBN|lb|Lebanon|Lebanese|5.8|28|8|Beirut
JOR|jo|Jordan|Jordanian|11.5|56|18|Amman
PSE|ps|Palestine|Palestinian|5.6|14|3|Ramallah@31.98,35.22,1.2;Gaza
KWT|kw|Kuwait|Kuwaiti|5|153|18|Kuwait City
QAT|qa|Qatar|Qatari|3.1|222|20|Doha
BHR|bh|Bahrain|Bahraini|1.6|47|9|Manama
ARE|ae|United Arab Emirates|Emirati|11.3|549|29|Abu Dhabi;Dubai
OMN|om|Oman|Omani|5.5|104|16|Muscat;Salalah
YEM|ye|Yemen|Yemeni|41.8|17|18|Sanaa;Aden
MAR|ma|Morocco|Moroccan|38.4|166|27|Rabat@34.0,-6.75,1.9;Casablanca;Agadir
SAH|eh|Western Sahara|Sahrawi|.6|1|2|Laayoune
DZA|dz|Algeria|Algerian|47.4|269|36|Algiers;Oran;Ouargla;Tamanrasset
TUN|tn|Tunisia|Tunisian|12.3|56|13|Tunis
LBY|ly|Libya|Libyan|7.5|47|14|Tripoli;Benghazi;Sabha
SDN|sd|Sudan|Sudanese|51.7|31|18|Khartoum;Port Sudan;Nyala
SSD|ss|South Sudan|South Sudanese|12.2|5|7|Juba
ERI|er|Eritrea|Eritrean|3.6|2.2|11|Asmara
ETH|et|Ethiopia|Ethiopian|135|117|29|Addis Ababa;Mekele@13.5,39.47,.5
DJI|dj|Djibouti|Djiboutian|1.2|4.6|4|Djibouti
SOM|so|Somalia|Somali|19.6|13|6|Mogadishu;Hargeisa=Hargeysa
KEN|ke|Kenya|Kenyan|57.5|132|17|Nairobi;Mombasa
UGA|ug|Uganda|Ugandan|51.4|64|14|Kampala
RWA|rw|Rwanda|Rwandan|14.6|14.8|11|Kigali
BDI|bi|Burundi|Burundian|14.4|7|6|Bujumbura
TZA|tz|Tanzania|Tanzanian|70.5|86|14|Dodoma;Dar es Salaam
MWI|mw|Malawi|Malawian|22|11|4|Lilongwe
MOZ|mz|Mozambique|Mozambican|35.6|24|7|Maputo;Beira;Pemba
ZMB|zm|Zambia|Zambian|21.9|28|9|Lusaka
ZWE|zw|Zimbabwe|Zimbabwean|17|38|12|Harare
BWA|bw|Botswana|Botswanan|2.6|19|6|Gaborone
NAM|na|Namibia|Namibian|3.1|14|6|Windhoek
SWZ|sz|Eswatini|Swazi|1.25|5|2|Mbabane
LSO|ls|Lesotho|Basotho|2.4|2.4|2|Maseru
MDG|mg|Madagascar|Malagasy|32.7|18|5|Antananarivo
MUS|mu|Mauritius|Mauritian|1.27|15.5|1|Port Louis
AGO|ao|Angola|Angolan|39|113|22|Luanda
COD|cd|DR Congo|Congolese|113|79|15|Kinshasa@-4.42,15.4,14;Lubumbashi;Kisangani;Goma
COG|cg|Republic of the Congo|Congolese|6.5|15|7|Brazzaville@-3.95,15.05,2.5;Pointe-Noire
GAB|ga|Gabon|Gabonese|2.6|21|5|Libreville
GNQ|gq|Equatorial Guinea|Equatorial Guinean|1.9|13|4|Malabo
CMR|cm|Cameroon|Cameroonian|30|56|12|Yaoundé;Garoua
CAF|cf|Central African Republic|Central African|5.5|3|4|Bangui
TCD|td|Chad|Chadian|21|19|13|N’Djamena=Ndjamena;Faya-Largeau=Faya Largeau
NER|ne|Niger|Nigerien|28|22|9|Niamey;Agadez
MLI|ml|Mali|Malian|25|23|12|Bamako;Gao
BFA|bf|Burkina Faso|Burkinabe|24|27|9|Ouagadougou
MRT|mr|Mauritania|Mauritanian|5.3|11|7|Nouakchott
SEN|sn|Senegal|Senegalese|19|35|9|Dakar
GMB|gm|Gambia|Gambian|2.8|2.7|1|Banjul
GNB|gw|Guinea-Bissau|Bissau-Guinean|2.25|2.5|2|Bissau
GIN|gn|Guinea|Guinean|15|30|6|Conakry
SLE|sl|Sierra Leone|Sierra Leonean|8.8|8|3|Freetown
LBR|lr|Liberia|Liberian|5.7|5.2|2|Monrovia
CIV|ci|Côte d’Ivoire|Ivorian|32.7|94|9|Yamoussoukro;Abidjan
GHA|gh|Ghana|Ghanaian|35|88|10|Accra
TGO|tg|Togo|Togolese|9.7|10|4|Lomé
BEN|bj|Benin|Beninese|14.8|23|5|Cotonou
CPV|cv|Cabo Verde|Cabo Verdean|.53|2.9|1|Praia
CUB|cu|Cuba|Cuban|10.9|105|19|Havana
JAM|jm|Jamaica|Jamaican|2.8|20|3|Kingston
HTI|ht|Haiti|Haitian|11.9|33|2|Port-au-Prince
DOM|do|Dominican Republic|Dominican|11.5|128|8|Santo Domingo
BHS|bs|Bahamas|Bahamian|.4|16|1|Nassau
TTO|tt|Trinidad and Tobago|Trinidadian|1.5|26|3|Port of Spain=Port-of-Spain
GTM|gt|Guatemala|Guatemalan|18.7|121|8|Guatemala City=Guatemala
BLZ|bz|Belize|Belizean|.42|3.2|1|Belmopan
HND|hn|Honduras|Honduran|11|39|7|Tegucigalpa
SLV|sv|El Salvador|Salvadoran|6.4|37|7|San Salvador
NIC|ni|Nicaragua|Nicaraguan|7|20|7|Managua
CRI|cr|Costa Rica|Costa Rican|5.2|103|2|San José=San Jose
PAN|pa|Panama|Panamanian|4.6|91|3|Panama City
COL|co|Colombia|Colombian|53.4|428|30|Bogotá=Bogota;Medellín;Barranquilla;Leticia
VEN|ve|Venezuela|Venezuelan|28.5|109|24|Caracas;Maracaibo;Ciudad Guayana
GUY|gy|Guyana|Guyanese|.84|26|2|Georgetown
SUR|sr|Suriname|Surinamese|.64|4.5|2|Paramaribo
ECU|ec|Ecuador|Ecuadorian|18.3|125|15|Quito;Guayaquil
PER|pe|Peru|Peruvian|34.6|303|27|Lima;Arequipa;Iquitos;Cusco=Cuzco
BOL|bo|Bolivia|Bolivian|12.6|56|13|La Paz;Santa Cruz
PRY|py|Paraguay|Paraguayan|7|46|9|Asunción
URY|uy|Uruguay|Uruguayan|3.4|79|8|Montevideo
CHL|cl|Chile|Chilean|19.9|344|27|Santiago;Antofagasta;Puerto Montt;Punta Arenas
'''
# Rounds of nuclear weapons, in proportion to the real stocks but brought closer together. Nobody else has any.
NUKES = {'USA': 24, 'RUS': 24, 'CHN': 12, 'FRA': 7, 'GBR': 6, 'IND': 5, 'PAK': 5, 'ISR': 3, 'PRK': 2}
BLOCS = {
    'NATO': 'USA CAN GBR FRA DEU ITA ESP PRT BEL NLD LUX DNK NOR SWE FIN ISL POL CZE SVK HUN ROU BGR SVN HRV ALB MNE MKD GRC TUR EST LVA LTU',
    'EU': 'AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE',
    'G7': 'USA CAN GBR FRA DEU ITA JPN',
    'G20': 'USA CAN GBR FRA DEU ITA JPN ARG AUS BRA CHN IND IDN MEX RUS SAU ZAF KOR TUR',
    'BRICS': 'BRA RUS IND CHN ZAF EGY ETH IRN ARE IDN',
    'CSTO': 'RUS BLR KAZ KGZ TJK',
    'SCO': 'CHN RUS IND PAK KAZ KGZ TJK UZB IRN BLR',
    'ASEAN': 'BRN KHM IDN LAO MYS MMR PHL SGP THA VNM TLS',
    'GCC': 'SAU ARE KWT QAT BHR OMN',
    'Arab League': 'DZA BHR DJI EGY IRQ JOR KWT LBN LBY MRT MAR OMN PSE QAT SAU SOM SDN SYR TUN ARE YEM',
    'African Union': 'DZA AGO BEN BWA BFA BDI CPV CMR CAF TCD COD COG CIV DJI EGY GNQ ERI SWZ ETH GAB GMB GHA GIN GNB KEN LSO LBR LBY MDG MWI MLI MRT MUS MAR MOZ NAM NER NGA RWA SAH SEN SLE SOM ZAF SSD SDN TZA TGO TUN UGA ZMB ZWE',
    'ECOWAS': 'BEN CPV CIV GMB GHA GIN GNB LBR NGA SEN SLE TGO',
    'Sahel States': 'MLI NER BFA',
    'Mercosur': 'ARG BRA PRY URY BOL',
    'AUKUS': 'AUS GBR USA',
    'ANZUS': 'AUS NZL USA',
}
# What stands between two countries besides the blocs. ally: a treaty of mutual defence; friend; tense; foe.
TIES = '''
ally USA JPN; ally USA KOR; ally USA PHL; ally RUS PRK; ally CHN PRK; ally RUS BLR; ally TUR AZE; ally SAU PAK; ally IND BTN; ally FRA GRC;
friend USA ISR; friend USA TWN; friend USA SAU; friend USA AUS; friend USA SGP; friend USA THA; friend USA UKR; friend USA EGY; friend USA JOR; friend USA QAT; friend USA MAR; friend USA IND;
friend JPN AUS; friend JPN KOR; friend JPN TWN; friend JPN IND; friend JPN PHL; friend KOR POL; friend AUS NZL; friend AUS PNG;
friend GBR UKR; friend FRA UKR; friend DEU UKR; friend POL UKR; friend CAN UKR; friend LTU UKR; friend LVA UKR; friend EST UKR; friend ITA UKR; friend SWE UKR; friend FIN UKR; friend DNK UKR; friend NOR UKR;
friend CHN RUS; friend CHN PAK; friend CHN IRN; friend CHN KHM; friend CHN LAO; friend CHN MMR; friend RUS IRN; friend RUS IND; friend RUS SRB; friend RUS VEN; friend RUS CUB; friend RUS NIC; friend RUS MLI; friend RUS NER; friend RUS BFA; friend RUS CAF; friend RUS KAZ; friend RUS VNM;
friend IRN IRQ; friend IRN VEN; friend CUB VEN; friend TUR PAK; friend TUR QAT; friend TUR SOM; friend TUR SYR; friend SAU EGY; friend SAU ARE; friend ARE EGY; friend ARE ISR; friend BHR ISR; friend MAR ISR; friend FRA ARE; friend FRA IND; friend FRA ARM; friend IND ARM; friend IND VNM; friend IND LKA;
friend ZAF BRA; friend BRA ARG; friend ARG USA; friend NGA GHA; friend DZA SAH; friend EGY SOM; friend KEN UGA; friend KEN TZA; friend CYP GRC; friend DEU ISR; friend CHN ETH; friend CHN BRA; friend CHN ZAF;
foe RUS UKR; foe KOR PRK; foe USA PRK; foe JPN PRK; foe USA IRN; foe ISR IRN; foe IND PAK; foe CHN TWN; foe ISR SYR; foe ISR LBN; foe ISR YEM; foe SAH MAR;
tense USA RUS; tense USA CHN; tense USA CUB; tense USA VEN; tense GBR RUS; tense POL RUS; tense FRA RUS; tense DEU RUS; tense LTU RUS; tense LVA RUS; tense EST RUS; tense FIN RUS; tense SWE RUS; tense ROU RUS; tense MDA RUS; tense GEO RUS; tense JPN RUS; tense POL BLR; tense LTU BLR; tense UKR BLR;
tense CHN IND; tense CHN JPN; tense CHN PHL; tense CHN VNM; tense ISR PSE; tense ISR TUR; tense ISR IRQ; tense SAU IRN; tense ARE IRN; tense BHR IRN; tense SAU YEM; tense ARM AZE; tense GRC TUR; tense CYP TUR; tense SRB KOS; tense DZA MAR; tense EGY ETH; tense ERI ETH; tense SOM ETH; tense SDN TCD; tense SDN ETH; tense SDN ARE; tense COD RWA; tense BDI RWA; tense GUY VEN; tense COL VEN; tense GBR ARG; tense PAK AFG; tense THA KHM; tense DZA MLI; tense NER BEN; tense CIV BFA; tense HTI DOM; tense BGD IND; tense BGD MMR; tense KGZ TJK; tense BOL CHL; tense LBY EGY
'''
# How settled a country is, 0..100. 65 where nothing is said.
CALM = dict(CHE=95, NOR=94, DNK=94, FIN=93, ISL=95, NZL=92, SWE=90, CAN=90, NLD=89, LUX=93, AUS=90, SGP=95, JPN=92, DEU=86, AUT=88, IRL=90, PRT=88, BEL=84, GBR=82, FRA=76, ITA=78, ESP=80, USA=76, KOR=84, TWN=86, CZE=86, EST=86, LVA=80, LTU=82, POL=80, SVK=78, SVN=88, HUN=76, HRV=80, ROU=72, BGR=72, GRC=76, CYP=80, MLT=86, CHN=80, VNM=78, MYS=78, IDN=68, THA=62, PHL=60, IND=66, BGD=48, PAK=42, LKA=56, NPL=54, BTN=84, AFG=26,
    IRN=48, IRQ=42, SYR=26, LBN=34, JOR=68, ISR=62, PSE=26, SAU=74, ARE=86, QAT=86, KWT=82, BHR=70, OMN=82, YEM=18, TUR=60, EGY=56, LBY=28, TUN=56, DZA=60, MAR=70, SAH=50, SDN=14, SSD=16, ERI=50, ETH=36, DJI=60, SOM=16, KEN=56, UGA=52, RWA=66, BDI=42, TZA=66, MWI=60, MOZ=44, ZMB=66, ZWE=46, BWA=82, NAM=76, ZAF=56, SWZ=56, LSO=54, MDG=48, MUS=86, AGO=56, COD=24, COG=46, GAB=54, GNQ=48, CMR=40, CAF=20, TCD=30, NER=32, MLI=24, BFA=24, MRT=56, SEN=68, GMB=62, GNB=44, GIN=42, SLE=54, LBR=56, CIV=58, GHA=72, TGO=54, BEN=62, NGA=40, CPV=82,
    RUS=58, UKR=52, BLR=58, MDA=60, GEO=60, ARM=60, AZE=66, KAZ=72, UZB=68, TKM=66, KGZ=58, TJK=56, MNG=74, PRK=56, MMR=20, LAO=66, KHM=62, BRN=88, TLS=64, PNG=48, FJI=68, MEX=54, GTM=52, BLZ=66, HND=46, SLV=64, NIC=50, CRI=84, PAN=74, CUB=50, JAM=62, HTI=10, DOM=68, BHS=78, TTO=64, COL=54, VEN=32, GUY=68, SUR=64, ECU=48, PER=52, BOL=50, PRY=66, URY=86, CHL=78, ARG=64, BRA=66, SRB=66, BIH=60, KOS=60, ALB=72, MNE=74, MKD=72)
# Good and bad at, for the choice of a country. Only the leading ones have words of their own.
WORDS = {
    'USA': ('The strongest navy and air force|Oil, gas and coal of its own|Leads in research', 'Friends and foes on every ocean|Little rare earth'),
    'CHN': ('The largest industry in the world|Most of the rare earths|A vast army', 'Imports oil and gas by sea|Uneasy neighbours'),
    'RUS': ('Oil, gas, coal and iron in plenty|The most nuclear weapons|Room to fall back', 'A small economy for its size|Long borders to watch'),
    'IND': ('A huge pool of manpower|Coal and iron of its own|Good farmland', 'Imports most of its oil|Two armed neighbours'),
    'JPN': ('Excellent electronics|A modern navy|A calm, wealthy people', 'Almost nothing in the ground|Everything comes by sea'),
    'DEU': ('Strong industry|Allies on every side|Skilled people', 'Imports its oil and gas|A small army for its wealth'),
    'GBR': ('An island with a good navy|North Sea oil and gas|Nuclear weapons', 'Little iron or uranium|Imports food'),
    'FRA': ('Nuclear power and weapons|Rich farmland|Bases overseas', 'Little oil or gas|Restless at times'),
    'ITA': ('In the middle of the Mediterranean|Good industry|Strong allies', 'Imports most of its power|Long coasts to guard'),
    'BRA': ('The best farmland in the south|Iron and offshore oil|No strong enemy near', 'Far from its partners|Little coal or gas'),
    'CAN': ('Oil, uranium and iron|Protected by two oceans|Calm and wealthy', 'Few people in a vast land|A small army'),
    'KOR': ('Electronics and steel|A strong, modern army|Excellent shipyards', 'An armed neighbour at the door|No oil, gas or iron'),
    'AUS': ('Iron, coal, uranium and rare earths|Hard to invade|Calm and wealthy', 'Few people|Little oil'),
    'MEX': ('Offshore oil|A big neighbour to trade with|Many working hands', 'A weak air force and navy|Unrest inside'),
    'IDN': ('Coal and gas|Holds the straits between two oceans|Many people', 'Thousands of islands to guard|Little technology'),
    'SAU': ('The richest oil fields of all|Money for modern arms', 'Desert: little food|Few soldiers of its own'),
    'TUR': ('Holds the way into the Black Sea|A large army|Food of its own', 'Little oil or gas|Tense borders'),
    'IRN': ('Oil and gas in plenty|Mountains all around|Missiles', 'Sanctions and few friends|A poor economy'),
    'ISR': ('First-class air force and electronics|The best missile defence|Nuclear weapons', 'Very small, with no room to fall back|Hostile neighbours'),
    'EGY': ('Holds the Suez Canal|A large army|The Nile feeds it', 'Desert beyond the river|Short of money'),
    'ZAF': ('Coal, iron, uranium and rare earths|Strongest in the south of Africa', 'No oil|Unrest and power cuts'),
    'NGA': ('Oil and gas|The most people in Africa', 'Unrest in the north|Little industry'),
    'PAK': ('A large army|Nuclear weapons|Many people', 'A stronger rival next door|Little oil, and little money'),
    'UKR': ('Some of the best farmland on Earth|Iron, coal and uranium|A battle-hardened army', 'A strong enemy on its border|A poor economy'),
    'ARG': ('Rich farmland|Shale oil and gas|Nobody near who threatens it', 'Money troubles|Far from everything'),
    'PRK': ('A very large army|Coal and iron|Nuclear weapons', 'Poor and alone|Short of food and oil'),
}
# Better at electronics and arms than their wealth says
EDGE = dict(USA=8, CHN=16, RUS=10, IND=10, JPN=12, KOR=14, TWN=18, ISR=10, DEU=5, NLD=10, UKR=12, IRN=14, PRK=22, TUR=5, PAK=10, SWE=5, GBR=4, FRA=5)
# How much of a country's arms is at sea, 1 = as strong there as elsewhere; .8 where nothing is said
NAVY = dict(USA=1, CHN=1, RUS=.8, IND=.85, JPN=1.25, GBR=1.2, FRA=1.05, KOR=.95, ITA=1.15, AUS=1.1, TUR=.8, BRA=.85, CAN=.9, DEU=.75, EGY=.7, IRN=.55, PAK=.55, ISR=.45, UKR=.15, SAU=.5, NGA=.5, PRK=.5, MEX=.7, ARG=.7, IDN=.75, ZAF=.6, TWN=.8, GRC=1.1, ESP=1.1, NLD=1.1, NOR=1.1, SGP=.9, CHL=1, PER=.8)

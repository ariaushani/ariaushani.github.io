# Real deposits: resource | name | lat | lon | richness .5..2. Compiled from general knowledge; places to about 20 km.
SITES = '''
oil|Permian Basin|31.9|-102.3|1.9
oil|Eagle Ford|28.7|-98.6|1.1
oil|Bakken|47.9|-103.2|1.2
oil|Prudhoe Bay|70.2|-148.6|.8
oil|San Joaquin Valley|35.4|-119.4|.6
oil|Mississippi Canyon|28.4|-89.0|1.2
oil|Athabasca oil sands|57.0|-111.6|1.8
oil|Hibernia|46.75|-48.8|.6
oil|Cantarell|19.8|-92.3|1.1
oil|Poza Rica|20.5|-97.5|.6
oil|Orinoco Belt|8.3|-64.6|1.6
oil|Lake Maracaibo|9.9|-71.5|1.0
oil|Llanos|4.6|-71.6|.7
oil|Sacha|-.3|-76.9|.6
oil|Tupi|-25.4|-42.8|1.6
oil|Campos Basin|-22.4|-40.2|1.1
oil|Stabroek|8.0|-57.0|1.4
oil|Vaca Muerta|-38.3|-68.8|1.0
oil|Statfjord|61.25|1.85|.9
oil|Johan Sverdrup|58.85|2.55|1.1
oil|Forties|57.7|.95|.9
oil|Samotlor|61.1|76.7|1.7
oil|Romashkino|54.6|52.5|1.3
oil|Vankor|67.8|83.6|.9
oil|Okha|53.5|142.8|.7
oil|Tengiz|46.1|53.4|1.3
oil|Kashagan|46.2|51.6|1.0
oil|Azeri-Chirag|40.0|51.3|1.1
oil|Ghawar|25.2|49.3|2
oil|Safaniya|27.65|49.2|1.4
oil|Shaybah|22.5|54.0|1.1
oil|Burgan|28.95|47.95|1.7
oil|Rumaila|30.3|47.35|1.6
oil|Kirkuk|35.5|44.3|1.1
oil|Ahvaz|31.35|48.9|1.6
oil|Gachsaran|30.3|50.9|1.1
oil|Zakum|24.85|53.7|1.5
oil|Al Shaheen|26.6|51.95|.8
oil|Marib|15.6|45.8|.5
oil|Fahud|22.3|56.5|.8
oil|Gulf of Suez|28.5|33.2|.6
oil|Sirte Basin|28.9|19.8|1.4
oil|Hassi Messaoud|31.7|6.05|1.2
oil|Niger Delta|4.6|6.3|1.3
oil|Bonga|4.55|4.6|.9
oil|Girassol|-7.65|11.7|1.2
oil|Cabinda|-5.6|11.8|.8
oil|Rabi|-1.9|9.9|.6
oil|Heglig|9.95|29.4|.6
oil|Daqing|46.6|125.0|1.2
oil|Shengli|37.6|118.6|1.0
oil|Changqing|37.0|108.2|.9
oil|Tarim Basin|41.2|84.0|.8
oil|Bohai Bay|38.6|119.6|.8
oil|Mumbai High|19.4|71.4|.8
oil|Barmer|25.9|71.3|.6
oil|Duri|1.4|101.2|.8
oil|Seria|4.7|114.3|.6
oil|Bach Ho|9.8|107.95|.6
oil|Baram Delta|4.8|113.3|.6
oil|Ploiești|45.05|26.1|.5
oil|Adıyaman|37.8|38.4|.5
oil|Gippsland Basin|-38.45|148.0|.5
oil|Albertine Graben|1.75|31.3|.5
gas|Marcellus Shale|41.6|-76.6|1.8
gas|Haynesville|32.2|-93.8|1.3
gas|Montney|56.2|-120.8|1.2
gas|Burgos Basin|26.0|-98.6|.6
gas|Camisea|-11.8|-73.0|.7
gas|Margarita|-21.2|-63.8|.7
gas|Neuquén Basin|-38.9|-69.6|1.0
gas|Columbus Basin|10.0|-60.4|.8
gas|Troll|60.65|3.7|1.3
gas|Snøhvit|71.5|21.2|.7
gas|Groningen|53.3|6.75|.6
gas|West Sole|53.7|1.1|.8
gas|Po Valley|45.0|10.6|.5
gas|Shebelinka|49.45|36.55|.7
gas|Urengoy|66.5|76.8|2
gas|Yamburg|68.0|75.8|1.6
gas|Bovanenkovo|70.4|68.4|1.6
gas|Orenburg|51.7|55.0|1.0
gas|Chayanda|60.4|111.5|.9
gas|Karachaganak|51.3|53.3|.9
gas|Galkynysh|37.3|62.3|1.7
gas|Shah Deniz|39.9|50.4|1.0
gas|Gazli|40.1|63.5|.8
gas|South Pars|27.6|52.7|1.9
gas|North Field|25.9|51.7|2
gas|Khuff|24.5|48.6|1.0
gas|Nile Delta|31.95|31.4|1.0
gas|Leviathan|33.0|33.6|.9
gas|Hassi R’Mel|32.9|3.3|1.4
gas|Bahr Essalam|33.8|12.6|.6
gas|Rovuma Basin|-10.6|40.9|1.1
gas|Soyo|-6.3|11.9|.6
gas|Bonny|4.3|7.2|1.0
gas|Tortue|15.95|-17.2|.7
gas|Sichuan Basin|30.6|105.4|1.1
gas|Sulige|38.7|108.3|1.0
gas|Kela|41.9|81.8|.9
gas|Krishna Godavari Basin|16.3|82.2|.7
gas|Sui|28.65|69.2|.7
gas|Titas|23.95|91.1|.8
gas|Yadana|15.1|94.8|.7
gas|Erawan|9.1|101.4|.7
gas|Mahakam|-.6|117.4|.8
gas|Tangguh|-2.4|133.1|.8
gas|Central Luconia|4.6|112.2|.9
coal|Semirara|13.0|121.2|.5
gas|Hides|-5.95|142.8|.7
gas|North West Shelf|-19.6|116.1|1.4
gas|Taranaki|-39.4|173.6|.5
gas|Niigata|37.3|138.7|.5
coal|Powder River Basin|43.9|-105.6|1.8
coal|Appalachia|37.8|-81.8|1.3
coal|Illinois Basin|38.4|-88.6|.9
coal|Elk Valley|49.9|-114.8|.8
coal|Sabinas|27.9|-101.3|.5
coal|Cerrejón|11.0|-72.7|1.0
coal|Candiota|-31.6|-53.7|.5
coal|Upper Silesia|50.2|18.8|1.0
coal|Lusatia|51.6|14.4|.7
coal|Rhineland|50.9|6.5|.7
coal|Ruhr|51.6|7.3|.5
coal|Donbas|48.3|38.6|1.2
coal|Bełchatów|51.25|19.3|.7
coal|Kolubara|44.4|20.3|.5
coal|Zonguldak|41.4|31.9|.5
coal|Soma|39.2|27.7|.6
coal|Kuzbass|54.3|86.7|1.8
coal|Kansk-Achinsk|55.6|90.5|1.2
coal|Vorkuta|67.4|64.2|.8
coal|Neryungri|56.6|124.7|1.0
coal|Ekibastuz|51.75|75.3|1.2
coal|Karaganda|49.7|72.9|1.0
coal|Tavan Tolgoi|43.6|105.5|1.1
coal|Shanxi|37.6|112.4|1.9
coal|Ordos|39.4|109.8|1.9
coal|Hegang|47.3|130.3|.8
coal|Huainan|32.7|116.8|1.0
coal|Turpan-Hami|42.8|93.4|1.0
coal|Anju|39.6|125.7|.8
coal|Samcheok|37.3|129.0|.5
coal|Kushiro|43.1|144.2|.5
coal|Jharia|23.75|86.4|1.5
coal|Korba|22.35|82.7|1.3
coal|Talcher|20.95|85.2|1.1
coal|Singareni|18.6|79.8|.8
coal|Thar|24.8|70.4|.8
coal|Quảng Ninh|21.1|107.3|.8
coal|South Sumatra|-3.7|103.8|1.0
coal|East Kalimantan|.6|117.3|1.5
coal|South Kalimantan|-3.0|115.6|1.1
coal|Bowen Basin|-22.0|148.1|1.7
coal|Hunter Valley|-32.5|151.0|1.2
coal|Latrobe Valley|-38.25|146.5|.6
coal|Highveld|-26.2|29.3|1.5
coal|Waterberg|-23.7|27.6|1.0
coal|Hwange|-18.4|26.5|.6
coal|Moatize|-16.1|33.8|.9
coal|Enugu|6.5|7.4|.5
coal|Tabas|33.6|56.9|.5
coal|Svea|77.9|16.7|.5
iron|Mesabi Range|47.5|-92.6|1.2
iron|Labrador Trough|52.9|-67.0|1.3
iron|Peña Colorada|19.4|-104.1|.7
iron|Carajás|-6.05|-50.2|2
iron|Iron Quadrangle|-20.1|-43.7|1.5
iron|Cerro Bolívar|7.5|-63.3|.9
iron|Mutún|-19.2|-57.9|.6
iron|Marcona|-15.2|-75.1|.7
iron|Atacama|-27.4|-70.4|.6
iron|Sierra Grande|-41.6|-65.4|.5
iron|Kiruna|67.85|20.2|1.2
iron|Erzberg|47.5|14.9|.5
iron|Lorraine|49.3|6.0|.5
iron|Ljubija|44.9|16.6|.5
iron|Kryvyi Rih|47.9|33.4|1.4
iron|Kursk Magnetic Anomaly|51.3|37.6|1.6
iron|Kachkanar|58.7|59.5|1.0
iron|Kostomuksha|64.7|30.7|.8
iron|Kostanay|52.9|63.1|1.0
iron|Divriği|39.4|38.1|.6
iron|Gol-e-Gohar|29.1|55.3|1.0
iron|Kediet ej Jill|22.7|-12.7|1.0
iron|Gara Djebilet|26.8|-7.4|.8
iron|Nimba|7.5|-8.5|.8
iron|Simandou|8.6|-8.9|1.3
iron|Tonkolili|8.9|-11.7|.7
iron|Itakpe|7.6|6.3|.6
iron|Belinga|1.1|13.2|.7
iron|Bahariya|28.3|28.9|.6
iron|Sishen|-27.75|23.0|1.3
iron|Thabazimbi|-24.6|27.4|.8
iron|Pilbara|-22.6|118.2|2
iron|Middleback Range|-33.2|137.1|.6
iron|Anshan|41.1|123.0|1.2
iron|Panzhihua|26.6|101.7|.9
iron|Hebei|40.2|118.3|.9
iron|Musan|42.2|129.2|.9
iron|Singhbhum|22.1|85.4|1.4
iron|Bailadila|18.7|81.2|1.1
iron|Ballari|15.1|76.7|.9
iron|Chiniot|31.7|72.9|.5
iron|Thạch Khê|18.4|106.0|.6
iron|Cilacap|-7.5|109.3|.5
iron|Wadi Sawawin|27.9|35.8|.6
uranium|Athabasca Basin|57.8|-105.0|2
uranium|Wyoming|42.8|-107.6|.6
uranium|Colorado Plateau|38.3|-109.0|.6
uranium|Caetité|-14.0|-42.3|.6
uranium|Sierra Pintada|-34.6|-68.5|.5
uranium|Arlit|18.75|7.35|1.2
uranium|Rössing|-22.5|15.05|1.3
uranium|Witwatersrand|-26.7|27.0|.9
uranium|Kayelekera|-10.0|33.7|.5
uranium|Zhovti Vody|48.35|33.5|.8
uranium|Krasnokamensk|50.1|118.0|1.2
uranium|Khiagda|53.6|112.8|.7
uranium|Inkai|45.3|67.5|1.8
uranium|Muyunkum|44.0|69.6|1.5
uranium|Uchkuduk|42.15|63.55|1.0
uranium|Yili|43.6|81.2|.8
uranium|Fuzhou Jiangxi|27.9|116.3|.6
uranium|Jaduguda|22.65|86.35|.6
uranium|Tummalapalle|14.3|78.3|.6
uranium|Olympic Dam|-30.45|136.9|1.6
uranium|Ranger|-12.7|132.9|.7
uranium|Saghand|32.5|55.4|.5
uranium|Dera Ghazi Khan|30.1|70.3|.5
uranium|Pyongsan|38.3|126.4|.5
uranium|Limousin|46.0|1.4|.5
uranium|Dornod|49.1|114.3|.8
uranium|Cochas|-14.0|-70.4|.5
rare|Mountain Pass|35.5|-115.5|1.0
rare|Bayan Obo|41.8|109.97|2
rare|Jiangxi clays|25.4|115.0|1.4
rare|Mianning|28.5|102.0|1.0
rare|Weishan|34.9|117.2|.7
rare|Mount Weld|-28.85|122.5|1.2
rare|Nolans Bore|-22.6|133.2|.7
rare|Araxá|-19.6|-46.9|.9
rare|Catalão|-18.2|-47.9|.6
rare|Lovozero|67.9|34.8|1.0
rare|Tomtor|71.0|116.5|.8
rare|Chavara|8.95|76.6|.7
rare|Odisha sands|19.4|85.0|.6
rare|Kachin|25.9|98.4|1.0
rare|Lai Châu|22.3|103.3|.8
rare|Steenkampskraal|-31.0|18.6|.7
rare|Gakara|-3.6|29.4|.5
rare|Ngualla|-7.7|32.8|.6
rare|Lofdal|-20.3|14.7|.5
rare|Kvanefjeld|60.95|-45.9|.9
rare|Norra Kärr|58.1|14.6|.7
rare|Fen|59.25|9.3|.6
rare|Nechalacho|62.1|-112.6|.7
rare|Strange Lake|56.3|-64.1|.6
rare|Beylikova|39.6|31.2|.6
rare|Azov|47.3|37.0|.6
rare|Jongju|39.75|125.2|.7
rare|Mrima Hill|-4.5|39.25|.5
rare|Longonjo|-12.9|15.2|.5
rare|Kundybai|52.7|61.8|.6
coal|South Yorkshire|53.5|-1.2|.5
oil|Val d’Agri|40.3|15.9|.5
rare|Hongcheon|37.7|128.0|.5
iron|Yangyang|38.05|128.5|.5
gas|Söhlingen|53.1|9.6|.5
uranium|Wismut|50.7|12.7|.5
gas|Sakarya|42.4|31.0|.7
oil|Potwar|33.0|72.8|.5
oil|Dolyna|48.95|24.0|.5
gas|Urucu|-4.85|-65.3|.6
rare|Bukit Merah|4.7|101.0|.5
rare|Al Jalamid|31.3|40.0|.5
'''

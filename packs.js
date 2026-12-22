/* Наборы слов по возрасту и профессии, сразу на трёх языках.
   Слово: "картинка|русский|английский|вьетнамский (южный)|китайский|пиньинь".
   pics: true — слова годятся для игры «послушай и выбери картинку».
   Проверка: node tools/check-packs.js */
const PACKS = [
{ id: "k1", group: "Малыши", age: "3–6 лет", icon: "🐣", pics: true, note: "Только картинка и звук, читать не нужно", themes: [
  { title: "Животные", words: [
    "🐶|собака|dog|con chó|狗|gǒu", "🐱|кошка|cat|con mèo|猫|māo", "🐟|рыба|fish|con cá|鱼|yú", "🐦|птица|bird|con chim|鸟|niǎo", "🐔|курица|chicken|con gà|鸡|jī",
    "🐷|свинья|pig|con heo|猪|zhū", "🐮|корова|cow|con bò|牛|niú", "🐰|кролик|rabbit|con thỏ|兔子|tùzi", "🐘|слон|elephant|con voi|大象|dàxiàng", "🐵|обезьяна|monkey|con khỉ|猴子|hóuzi" ] },
  { title: "Еда", words: [
    "🍎|яблоко|apple|trái táo|苹果|píngguǒ", "🍌|банан|banana|trái chuối|香蕉|xiāngjiāo", "🥛|молоко|milk|sữa|牛奶|niúnǎi", "🍞|хлеб|bread|bánh mì|面包|miànbāo", "🍚|рис|rice|cơm|米饭|mǐfàn",
    "🥚|яйцо|egg|trứng|鸡蛋|jīdàn", "🍦|мороженое|ice cream|kem|冰淇淋|bīngqílín", "💧|вода|water|nước|水|shuǐ" ] },
  { title: "Цвета", words: [
    "🔴|красный|red|màu đỏ|红色|hóngsè", "🔵|синий|blue|màu xanh dương|蓝色|lánsè", "🟢|зелёный|green|màu xanh lá|绿色|lǜsè", "🟡|жёлтый|yellow|màu vàng|黄色|huángsè", "⚫|чёрный|black|màu đen|黑色|hēisè", "⚪|белый|white|màu trắng|白色|báisè" ] },
  { title: "Семья и дом", words: [
    "👩|мама|mom|má|妈妈|māma", "👨|папа|dad|ba|爸爸|bàba", "👶|малыш|baby|em bé|宝宝|bǎobao", "🏠|дом|house|nhà|房子|fángzi", "🛏️|кровать|bed|cái giường|床|chuáng", "⚽|мяч|ball|trái banh|球|qiú", "🧸|мишка|teddy bear|gấu bông|玩具熊|wánjù xióng", "🚗|машина|car|xe hơi|汽车|qìchē" ] }
] },
{ id: "k2", group: "Средние", age: "7–11 лет", icon: "🎒", pics: true, note: "Картинки, короткие слова и первые фразы", themes: [
  { title: "Школа", words: [
    "🏫|школа|school|trường học|学校|xuéxiào", "👩‍🏫|учительница|teacher|cô giáo|老师|lǎoshī", "📖|книга|book|cuốn sách|书|shū", "✏️|карандаш|pencil|bút chì|铅笔|qiānbǐ", "🎒|рюкзак|backpack|ba lô|书包|shūbāo",
    "✂️|ножницы|scissors|cái kéo|剪刀|jiǎndāo", "📝|домашнее задание|homework|bài tập về nhà|作业|zuòyè", "🧮|математика|math|toán|数学|shùxué" ] },
  { title: "Одежда", words: [
    "👕|футболка|T-shirt|áo thun|T恤|T xù", "👖|брюки|pants|cái quần|裤子|kùzi", "👗|платье|dress|cái đầm|裙子|qúnzi", "👟|кроссовки|sneakers|giày thể thao|运动鞋|yùndòngxié", "🧢|кепка|cap|cái nón|帽子|màozi", "🧦|носки|socks|vớ|袜子|wàzi" ] },
  { title: "Погода и природа", words: [
    "☀️|солнце|sun|mặt trời|太阳|tàiyáng", "🌧️|дождь|rain|mưa|雨|yǔ", "☁️|облако|cloud|mây|云|yún", "🌳|дерево|tree|cây|树|shù", "🌸|цветок|flower|bông hoa|花|huā", "🌊|море|sea|biển|大海|dàhǎi", "⛰️|гора|mountain|núi|山|shān", "🌙|луна|moon|mặt trăng|月亮|yuèliang" ] },
  { title: "Город и дорога", words: [
    "🚌|автобус|bus|xe buýt|公共汽车|gōnggòng qìchē", "🚲|велосипед|bicycle|xe đạp|自行车|zìxíngchē", "✈️|самолёт|airplane|máy bay|飞机|fēijī", "🏥|больница|hospital|bệnh viện|医院|yīyuàn", "🏪|магазин|shop|cửa hàng|商店|shāngdiàn", "🚦|светофор|traffic light|đèn giao thông|红绿灯|hónglǜdēng" ] },
  { title: "Занятия", words: [
    "🏊|плавать|swim|bơi|游泳|yóuyǒng", "🏃|бегать|run|chạy|跑步|pǎobù", "🎨|рисовать|draw|vẽ|画画|huàhuà", "🎤|петь|sing|hát|唱歌|chànggē", "💃|танцевать|dance|nhảy múa|跳舞|tiàowǔ", "😴|спать|sleep|ngủ|睡觉|shuìjiào" ] }
] },
{ id: "k3", group: "Подростки", age: "12–17 лет", icon: "🎧", note: "Живая речь, без сюсюканья", themes: [
  { title: "Общение", words: [
    "🤝|друг|friend|bạn|朋友|péngyou", "💬|сообщение|message|tin nhắn|信息|xìnxī", "📞|позвонить|call|gọi điện|打电话|dǎ diànhuà", "😂|смешной|funny|mắc cười|好笑|hǎoxiào", "😎|крутой|cool|ngầu|酷|kù", "🥱|скучный|boring|chán|无聊|wúliáo", "🎉|вечеринка|party|bữa tiệc|派对|pàiduì", "🤔|мнение|opinion|ý kiến|意见|yìjiàn" ] },
  { title: "Телефон и интернет", words: [
    "📱|телефон|phone|điện thoại|手机|shǒujī", "🌐|интернет|internet|internet|互联网|hùliánwǎng", "🔑|пароль|password|mật khẩu|密码|mìmǎ", "🎮|игра|game|trò chơi|游戏|yóuxì", "📷|фотография|photo|tấm hình|照片|zhàopiàn", "🎬|видео|video|video|视频|shìpín", "⬇️|скачать|download|tải xuống|下载|xiàzài", "🔋|батарея|battery|pin|电池|diànchí" ] },
  { title: "Чувства", words: [
    "😊|счастливый|happy|vui|开心|kāixīn", "😢|грустный|sad|buồn|难过|nánguò", "😡|злой|angry|giận|生气|shēngqì", "😰|волноваться|worry|lo lắng|担心|dānxīn", "😨|бояться|be afraid|sợ|害怕|hàipà", "🥳|гордиться|be proud|tự hào|自豪|zìháo", "😮|удивлённый|surprised|ngạc nhiên|惊讶|jīngyà", "😩|уставший|tired|mệt|累|lèi" ] },
  { title: "Учёба и будущее", words: [
    "🧪|экзамен|exam|kỳ thi|考试|kǎoshì", "🎓|университет|university|đại học|大学|dàxué", "💼|профессия|profession|nghề nghiệp|职业|zhíyè", "🌟|мечта|dream|ước mơ|梦想|mèngxiǎng", "🗣️|язык|language|ngôn ngữ|语言|yǔyán", "🧳|путешествовать|travel|du lịch|旅行|lǚxíng", "🏆|победить|win|chiến thắng|赢|yíng", "🎯|цель|goal|mục tiêu|目标|mùbiāo" ] }
] },
{ id: "med", group: "Медицина", age: "для врача", icon: "🩺", note: "Профессиональный словарь: пациент, клиника, наука", themes: [
  { title: "Пациент", words: [
    "🧑‍🦽|пациент|patient|bệnh nhân|病人|bìngrén", "🤒|симптом|symptom|triệu chứng|症状|zhèngzhuàng", "🔍|диагноз|diagnosis|chẩn đoán|诊断|zhěnduàn", "💊|лечение|treatment|điều trị|治疗|zhìliáo", "🧾|рецепт|prescription|toa thuốc|处方|chǔfāng",
    "🌡️|высокая температура|fever|sốt|发烧|fāshāo", "🤧|аллергия|allergy|dị ứng|过敏|guòmǐn", "❤️|артериальное давление|blood pressure|huyết áp|血压|xuèyā", "🩸|анализ крови|blood test|xét nghiệm máu|验血|yànxuè", "⚖️|доза|dose|liều lượng|剂量|jìliàng" ] },
  { title: "Клиника", words: [
    "🏥|хирургическая операция|surgery|phẫu thuật|手术|shǒushù", "🚑|неотложная помощь|emergency care|cấp cứu|急诊|jízhěn", "😷|наркоз|anesthesia|gây mê|麻醉|mázuì", "🦠|инфекция|infection|nhiễm trùng|感染|gǎnrǎn", "🔥|воспаление|inflammation|viêm|炎症|yánzhèng",
    "🎗️|опухоль|tumor|khối u|肿瘤|zhǒngliú", "🍬|сахарный диабет|diabetes|bệnh tiểu đường|糖尿病|tángniàobìng", "💔|инфаркт миокарда|heart attack|nhồi máu cơ tim|心肌梗死|xīnjī gěngsǐ", "⏳|хронический|chronic|mạn tính|慢性|mànxìng", "⚡|острый (о болезни)|acute|cấp tính|急性|jíxìng" ] },
  { title: "Наука", words: [
    "🔬|исследование|research|nghiên cứu|研究|yánjiū", "🧪|клиническое испытание|clinical trial|thử nghiệm lâm sàng|临床试验|línchuáng shìyàn", "📊|доказательства|evidence|bằng chứng|证据|zhèngjù", "📄|научная статья|scientific paper|bài báo khoa học|论文|lùnwén", "🎤|конференция|conference|hội nghị|会议|huìyì",
    "⚠️|побочное действие|side effect|tác dụng phụ|副作用|fùzuòyòng", "💉|вакцина|vaccine|vắc-xin|疫苗|yìmiáo", "🛡️|профилактика|prevention|phòng ngừa|预防|yùfáng", "📈|результат|result|kết quả|结果|jiéguǒ", "👨‍🏫|профессор|professor|giáo sư|教授|jiàoshòu" ] }
] },
{ id: "biz", group: "Бизнес", age: "для предпринимателя", icon: "💼", note: "Переговоры, деньги, документы", themes: [
  { title: "Переговоры", words: [
    "🏢|компания|company|công ty|公司|gōngsī", "🤝|партнёр|partner|đối tác|合作伙伴|hézuò huǒbàn", "🗣️|вести переговоры|negotiate|đàm phán|谈判|tánpàn", "📃|договор|contract|hợp đồng|合同|hétóng", "✍️|подпись|signature|chữ ký|签名|qiānmíng",
    "🏷️|коммерческое предложение|price quote|báo giá|报价|bàojià", "📅|крайний срок|deadline|hạn chót|截止日期|jiézhǐ rìqī", "🧑‍💼|клиент|client|khách hàng|客户|kèhù", "✅|соглашение|agreement|thỏa thuận|协议|xiéyì", "🎯|план|plan|kế hoạch|计划|jìhuà" ] },
  { title: "Деньги", words: [
    "💰|инвестиции|investment|đầu tư|投资|tóuzī", "📈|прибыль|profit|lợi nhuận|利润|lìrùn", "📉|убыток|loss|khoản lỗ|亏损|kuīsǔn", "💵|выручка|revenue|doanh thu|营业收入|yíngyè shōurù", "🧮|расходы|costs|chi phí|费用|fèiyòng",
    "🏛️|налог|tax|thuế|税|shuì", "🧾|счёт-фактура|invoice|hóa đơn|发票|fāpiào", "🏦|банковский счёт|bank account|tài khoản ngân hàng|银行账户|yínháng zhànghù", "💳|кредит|loan|khoản vay|贷款|dàikuǎn", "➗|процентная ставка|interest rate|lãi suất|利率|lìlǜ" ] },
  { title: "Дело", words: [
    "🌍|рынок|market|thị trường|市场|shìchǎng", "🥊|конкурент|competitor|đối thủ cạnh tranh|竞争对手|jìngzhēng duìshǒu", "👥|сотрудник|employee|nhân viên|员工|yuángōng", "👔|генеральный директор|general director|tổng giám đốc|总经理|zǒngjīnglǐ", "📣|реклама|advertising|quảng cáo|广告|guǎnggào",
    "🚚|доставка|delivery|giao hàng|送货|sònghuò", "📜|лицензия|license|giấy phép|许可证|xǔkězhèng", "🥧|доля в компании|share|cổ phần|股份|gǔfèn", "🎲|риск|risk|rủi ro|风险|fēngxiǎn", "🚀|стартап|startup|công ty khởi nghiệp|初创公司|chūchuàng gōngsī" ] }
] }
];

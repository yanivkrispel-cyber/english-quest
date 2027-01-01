// The mystery series (specs/fun.md, stage 3): Detective Chacho and a new episode a week, for A1 and A2.
// Checked by `node test/fun-check.js`; the number of episodes is also in src/World.js (MYSTERIES). Drawn by docs/fun/world.js.
// An episode: id, t (title), he, p (the first place), c (its people), s (the scenes), end (after the answer). A scene is one of:
//   { w, m, t, he, p }   w says t (w: coco, grumble or a pet; m: the pose), p: the place changes
//   { q, he, o, a }      a question about what was just said (a: the right one)
//   { clue, t, he }      a clue for the notebook, with a picture from nest/pics
//   { who, he, o, a, why }  the last question: who did it (o: the suspects); why: what Chacho says for each wrong one
// Everything is read by Chacho, so every t and why is recorded (tools/voice-list.js).
window.EQ_MYST = {
a1: [
{ id: 'a1-1', t: 'The Missing Cake', he: 'העוגה שנעלמה', p: 'kitchen', s: [
  { w: 'coco', m: 'cool', t: 'Hello! I am Detective Chacho. I can find everything!', he: 'שלום! אני הבלש צ׳אצ׳ו. אני יכול למצוא הכול!' },
  { w: 'coco', m: 'confused', t: 'But where are my glasses? Oh. They are on my face.', he: 'אבל איפה המשקפיים שלי? אה. הם על הפנים שלי.' },
  { w: 'cat', m: 'oops', t: 'Chacho, help! Today is my birthday, and my cake is not here!', he: 'צ׳אצ׳ו, הצילו! היום יום ההולדת שלי, והעוגה שלי לא כאן!' },
  { w: 'coco', m: 'thinking', t: 'What is on the table now?', he: 'מה יש על השולחן עכשיו?' },
  { w: 'cat', m: 'thinking', t: 'A plate, a spoon and an empty cup. But no cake!', he: 'צלחת, כפית וכוס ריקה. אבל אין עוגה!' },
  { q: 'What is not on the table?', he: 'מה לא נמצא על השולחן?', o: ['the cake', 'the spoon', 'the plate'], a: 0 },
  { clue: 'milk', t: 'The cup smells of milk. Our cake thief likes milk.', he: 'לכוס יש ריח של חלב. מי שלקח את העוגה אוהב חלב.' },
  { w: 'cat', m: 'oops', t: 'Look! The window is open. But it is a very small window.', he: 'תראו! החלון פתוח. אבל זה חלון קטן מאוד.' },
  { clue: 'window', t: 'The window is small. So the thief is small too.', he: 'החלון קטן. אז גם הגנב קטן.' },
  { q: 'What do we know about the thief?', he: 'מה אנחנו יודעים על הגנב?', o: ['The thief is small.', 'The thief is very tall.', 'The thief has a red hat.'], a: 0 },
  { w: 'elephant', m: 'happy', p: 'park', t: 'Me? No! I am very big. I cannot go through a small window.', he: 'אני? לא! אני גדול מאוד. אני לא יכול לעבור דרך חלון קטן.' },
  { w: 'lion', m: 'cool', t: 'I do not like milk. I drink orange juice every day.', he: 'אני לא אוהב חלב. אני שותה מיץ תפוזים כל יום.' },
  { w: 'turtle', m: 'oops', t: 'Cake? What cake? I do not have a cake behind me!', he: 'עוגה? איזו עוגה? אין לי עוגה מאחוריי!' },
  { q: 'What does the lion drink?', he: 'מה האריה שותה?', o: ['orange juice', 'milk', 'water'], a: 0 },
  { clue: 'strawberry', t: 'There is a strawberry on the grass. It is next to Shelly.', he: 'יש תות על הדשא. הוא ליד הצב.' },
  { who: 'Who has the cake?', he: 'אצל מי העוגה?', o: ['elephant', 'turtle', 'lion'], a: 1,
    why: { elephant: 'Peanut is too big for the small window.', lion: 'Leo does not like milk.' } }],
 end: [
  { w: 'turtle', m: 'oops', t: 'Yes, it is me. But look! Now there are strawberries on the cake!', he: 'כן, זה אני. אבל תראו! עכשיו יש תותים על העוגה!' },
  { w: 'turtle', m: 'celebrate', t: 'I love milk, and I love my friend. Happy birthday, Mochi!', he: 'אני אוהב חלב, ואני אוהב את החבר שלי. יום הולדת שמח, מוצ׳י!' },
  { w: 'coco', m: 'eat', t: 'The cake is here, and the detective is hungry. Case closed!', he: 'העוגה כאן, והבלש רעב. התיק סגור!' }] },

{ id: 'a1-2', t: 'The Lost Letter', he: 'האות שהלכה לאיבוד', p: 'town', s: [
  { w: 'coco', m: 'cool', t: 'Detective Chacho is in town today. I want to take the bus.', he: 'הבלש צ׳אצ׳ו בעיר היום. אני רוצה לנסוע באוטובוס.' },
  { w: 'coco', m: 'confused', t: 'But look at this sign. It says "us". Where is the bus?', he: 'אבל תסתכלו על השלט הזה. כתוב בו us. איפה האוטובוס?' },
  { q: 'Which letter is not there? _us', he: 'איזו אות חסרה? _us', o: ['B', 'T', 'M'], a: 0 },
  { w: 'sheep', m: 'oops', t: 'My sign says "ears". But I do not sell ears! I sell teddy bears!', he: 'בשלט שלי כתוב ears. אבל אני לא מוכרת אוזניים! אני מוכרת דובים, teddy bears!' },
  { clue: 'teddy-bear', t: 'Bus, bears. The letter B is not here! Someone has it.', he: 'bus, bears. האות B לא כאן! היא אצל מישהו.' },
  { w: 'giraffe', m: 'thinking', t: 'And I have an "all". I want to play with my ball!', he: 'ולי יש all. אני רוצה לשחק עם הכדור שלי!' },
  { q: 'What does the giraffe want?', he: 'מה הג׳ירפה רוצה?', o: ['a ball', 'a teddy bear', 'a bus'], a: 0 },
  { clue: 'foot', t: 'Look down! There are small purple footprints. They go to the park.', he: 'תסתכלו למטה! יש עקבות סגולים קטנים. הם מובילים לפארק.' },
  { w: 'coco', m: 'whisper', p: 'park', t: 'Shh. Someone is behind the tree, with a big bag.', he: 'ששש. מישהו נמצא מאחורי העץ, עם תיק גדול.' },
  { clue: 'tree', t: 'The bag says "B, B, B". It is very heavy.', he: 'על התיק כתוב B, B, B. הוא כבד מאוד.' },
  { q: 'Where is the bag?', he: 'איפה התיק?', o: ['behind the tree', 'on the bus', 'in the shop'], a: 0 },
  { w: 'cow', m: 'happy', t: 'I am black and white. I do not have purple feet.', he: 'אני שחורה ולבנה. אין לי רגליים סגולות.' },
  { w: 'grumble', m: 'happy', t: 'Hello. I am Grumble. I do not have a bag. This is my hat.', he: 'שלום. אני גראמבל. אין לי תיק. זה הכובע שלי.' },
  { w: 'fawn', m: 'thinking', t: 'I have a little blue bag. My lunch is in it.', he: 'יש לי תיק כחול קטן. ארוחת הצהריים שלי בתוכו.' },
  { who: 'Who has the letter B?', he: 'אצל מי האות B?', o: ['cow', 'fawn', 'grumble'], a: 2,
    why: { cow: 'Daisy does not have purple feet.', fawn: 'Fern has a little blue bag, not a big one.' } }],
 end: [
  { w: 'grumble', m: 'oops', t: 'Yes, I am the Word Thief! B looks like two biscuits. I am hungry!', he: 'כן, אני גנב המילים! B נראית כמו שתי עוגיות. אני רעב!' },
  { w: 'coco', m: 'laugh', t: 'You cannot eat a letter! Here, take a banana. It has a B!', he: 'אי אפשר לאכול אות! הנה, קח בננה. יש בה B!' },
  { w: 'coco', m: 'celebrate', t: 'Now the bus is a bus again. Case closed!', he: 'עכשיו האוטובוס שוב אוטובוס. התיק סגור!' }] },

{ id: 'a1-3', t: 'Who Is Singing?', he: 'מי שר כאן?', p: 'farm', s: [
  { w: 'coco', m: 'sleepy', t: 'It is ten o\'clock at night. Detective Chacho is in bed.', he: 'השעה עשר בלילה. הבלש צ׳אצ׳ו במיטה.' },
  { w: 'coco', m: 'surprised', t: 'La la la! What is that? Someone is singing at the farm!', he: 'לה לה לה! מה זה? מישהו שר בחווה!' },
  { w: 'donkey', m: 'sleepy', t: 'Every night I hear this song. I cannot sleep!', he: 'כל לילה אני שומע את השיר הזה. אני לא יכול לישון!' },
  { q: 'When does the donkey hear the song?', he: 'מתי החמור שומע את השיר?', o: ['every night', 'every morning', 'on Sunday'], a: 0 },
  { clue: 'singing', t: 'The song starts at ten and stops at eleven.', he: 'השיר מתחיל בעשר ונגמר באחת עשרה.' },
  { w: 'coco', m: 'listen', t: 'Listen. I can hear water. Splash, splash!', he: 'תקשיבו. אני שומע מים. שפריץ, שפריץ!' },
  { clue: 'bath', t: 'The singer is in the bath!', he: 'מי ששר נמצא באמבטיה!' },
  { q: 'What can Chacho hear?', he: 'מה צ׳אצ׳ו שומע?', o: ['water', 'a car', 'a dog'], a: 0 },
  { w: 'cow', m: 'sleepy', p: 'home', t: 'It is not me. I go to bed at eight o\'clock.', he: 'זאת לא אני. אני הולכת לישון בשמונה.' },
  { w: 'donkey', m: 'oops', t: 'It is not me! I do not like water. I never take a bath.', he: 'זה לא אני! אני לא אוהב מים. אני אף פעם לא מתרחץ.' },
  { w: 'coco', m: 'sneeze', t: 'Never? Achoo! Yes, I can smell that.', he: 'אף פעם? אפצ׳י! כן, אני מריח את זה.' },
  { w: 'sheep', m: 'oops', t: 'Who is singing? I do not know. Why is my hair wet? It is raining!', he: 'מי שר? אני לא יודעת. למה השיער שלי רטוב? יורד גשם!' },
  { q: 'What time does the cow go to bed?', he: 'באיזו שעה הפרה הולכת לישון?', o: ['at eight', 'at ten', 'at eleven'], a: 0 },
  { clue: 'moon', t: 'It is not raining. I can see the moon and the stars.', he: 'לא יורד גשם. אני רואה את הירח ואת הכוכבים.' },
  { who: 'Who is singing in the bath?', he: 'מי שר באמבטיה?', o: ['sheep', 'donkey', 'cow'], a: 0,
    why: { donkey: 'Dusty never takes a bath.', cow: 'Daisy goes to bed at eight.' } }],
 end: [
  { w: 'sheep', m: 'oops', t: 'Yes, it is me. I love to sing, but I am shy.', he: 'כן, זאת אני. אני אוהבת לשיר, אבל אני ביישנית.' },
  { w: 'donkey', m: 'happy', t: 'Your song is beautiful! But please sing at six o\'clock.', he: 'השיר שלך יפה! אבל בבקשה תשירי בשש.' },
  { w: 'coco', m: 'dance', t: 'Now we all sing and dance. Case closed!', he: 'עכשיו כולנו שרים ורוקדים. התיק סגור!' }] },

{ id: 'a1-4', t: 'The Magic Word', he: 'מילת הקסם', p: 'playroom', s: [
  { w: 'coco', m: 'happy', t: 'Good morning! Today all my friends are here to play.', he: 'בוקר טוב! היום כל החברים שלי כאן כדי לשחק.' },
  { w: 'lion', m: 'oops', t: 'Give me the ball! Now! Oh no. Why do I talk like that?', he: 'תן לי את הכדור! עכשיו! אוי לא. למה אני מדבר ככה?' },
  { w: 'fawn', m: 'oops', t: 'I want to say a nice word, but the word is not there!', he: 'אני רוצה להגיד מילה יפה, אבל המילה לא שם!' },
  { q: 'Which word is missing? "The ball, ______."', he: 'איזו מילה חסרה?', o: ['please', 'yellow', 'seven'], a: 0 },
  { clue: 'sad', t: 'The word "please" is gone. Now everyone is sad.', he: 'המילה please נעלמה. עכשיו כולם עצובים.' },
  { w: 'coco', m: 'thinking', t: 'Who is the thief? Look at the door.', he: 'מי הגנב? תסתכלו על הדלת.' },
  { clue: 'door', t: 'There is a purple hand on the door.', he: 'יש טביעת יד סגולה על הדלת.' },
  { q: 'What is on the door?', he: 'מה יש על הדלת?', o: ['a purple hand', 'a red hat', 'a green ball'], a: 0 },
  { w: 'lion', m: 'thinking', t: 'My hands are yellow. And I want the word back!', he: 'הידיים שלי צהובות. ואני רוצה את המילה בחזרה!' },
  { w: 'monster', m: 'happy', t: 'My hands are blue, and I can say "thank you".', he: 'הידיים שלי כחולות, ואני יודע להגיד thank you.' },
  { w: 'grumble', m: 'happy', t: 'Me again? I have no friends. Why do I need a nice word?', he: 'שוב אני? אין לי חברים. בשביל מה אני צריך מילה יפה?' },
  { q: 'What does Grumble say?', he: 'מה גראמבל אומר?', o: ['He has no friends.', 'He has a new ball.', 'He is hungry.'], a: 0 },
  { clue: 'house', t: 'I can see Grumble\'s house. There is one word in the window!', he: 'אני רואה את הבית של גראמבל. יש מילה אחת בחלון!' },
  { who: 'Who has the word "please"?', he: 'אצל מי המילה please?', o: ['lion', 'grumble', 'monster'], a: 1,
    why: { lion: 'Leo\'s hands are yellow.', monster: 'Fizz has blue hands.' } }],
 end: [
  { w: 'grumble', m: 'oops', t: 'I have the word, but I do not know how to use it.', he: 'המילה אצלי, אבל אני לא יודע איך להשתמש בה.' },
  { w: 'coco', m: 'whisper', t: 'It is easy. Say: "Can I play with you, please?"', he: 'זה קל. אומרים: Can I play with you, please?' },
  { w: 'grumble', m: 'happy', t: 'Can I play with you, please?', he: 'אפשר לשחק איתכם, בבקשה?' },
  { w: 'coco', m: 'celebrate', t: 'Yes! Now Grumble has friends. Case closed!', he: 'כן! עכשיו לגראמבל יש חברים. התיק סגור!' }] }
],

a2: [
{ id: 'a2-1', t: 'The Bike on the Beach', he: 'האופניים בחוף', p: 'park', s: [
  { w: 'coco', m: 'cool', t: 'My name is Chacho. Detective Chacho. Yesterday I had a very strange case.', he: 'שמי צ׳אצ׳ו. הבלש צ׳אצ׳ו. אתמול היה לי תיק מוזר מאוד.' },
  { w: 'giraffe', m: 'oops', t: 'I left my bike next to the tree. When I came back, it wasn\'t there!', he: 'השארתי את האופניים שלי ליד העץ. כשחזרתי, הם לא היו שם!' },
  { w: 'coco', m: 'thinking', t: 'When did you see it last?', he: 'מתי ראית אותם בפעם האחרונה?' },
  { w: 'giraffe', m: 'thinking', t: 'At three o\'clock. Then I went to buy an ice cream.', he: 'בשעה שלוש. אחר כך הלכתי לקנות גלידה.' },
  { q: 'What did Zuri do after three o\'clock?', he: 'מה זורי עשתה אחרי השעה שלוש?', o: ['She went to buy ice cream.', 'She rode her bike home.', 'She climbed a tree.'], a: 0 },
  { clue: 'shell', t: 'I found a small shell under the tree. So the thief came from the beach.', he: 'מצאתי צדף קטן מתחת לעץ. אז הגנב הגיע מהחוף.' },
  { w: 'coco', m: 'fly', p: 'beach', t: 'So I flew to the beach. It was hot, and I forgot my sunglasses.', he: 'אז עפתי לחוף. היה חם, ושכחתי את משקפי השמש.' },
  { clue: 'bike', t: 'There were bike tracks in the sand. They went to a little house.', he: 'היו סימני אופניים בחול. הם הובילו לבית קטן.' },
  { q: 'Where did the tracks go?', he: 'לאן הובילו הסימנים?', o: ['to a little house', 'into the sea', 'back to the park'], a: 0 },
  { w: 'lion', m: 'cool', p: 'town', t: 'I stayed at home all day. I washed my hair. It took five hours!', he: 'נשארתי בבית כל היום. חפפתי את השיער. זה לקח חמש שעות!' },
  { w: 'elephant', m: 'happy', t: 'A bike? The last time I sat on a bike, it became very flat.', he: 'אופניים? בפעם האחרונה שישבתי על אופניים הם נהיו שטוחים מאוד.' },
  { w: 'donkey', m: 'oops', p: 'beach', t: 'I was at the beach this morning. My grandma lives there. She was ill.', he: 'הייתי בחוף הבוקר. סבתא שלי גרה שם. היא הייתה חולה.' },
  { q: 'Why was the donkey at the beach?', he: 'למה החמור היה בחוף?', o: ['His grandma lives there.', 'He wanted to swim.', 'He sells ice cream.'], a: 0 },
  { clue: 'grandma', t: 'The little house had a sign: "Grandma\'s House. Please bring soup."', he: 'על הבית הקטן היה שלט: ״הבית של סבתא. נא להביא מרק״.' },
  { who: 'Who took the bike?', he: 'מי לקח את האופניים?', o: ['lion', 'elephant', 'donkey'], a: 2,
    why: { lion: 'Leo was at home. His hair was still wet!', elephant: 'Peanut makes bikes flat. This bike still worked. It left tracks in the sand!' } }],
 end: [
  { w: 'donkey', m: 'oops', t: 'I\'m sorry! Grandma needed hot soup, and I was too slow on foot.', he: 'אני מצטער! סבתא הייתה צריכה מרק חם, והייתי איטי מדי ברגל.' },
  { w: 'giraffe', m: 'happy', t: 'You can always use my bike. But next time, ask me first!', he: 'אתה תמיד יכול להשתמש באופניים שלי. אבל בפעם הבאה תשאל אותי קודם!' },
  { w: 'coco', m: 'eat', t: 'Grandma gave me soup too. It was delicious. Case closed!', he: 'סבתא נתנה מרק גם לי. הוא היה טעים מאוד. התיק סגור!' }] },

{ id: 'a2-2', t: 'The Day the Verbs Ran Away', he: 'היום שבו הפעלים ברחו', p: 'town', s: [
  { w: 'coco', m: 'confused', t: 'This morning I opened my newspaper. Half of the words weren\'t there!', he: 'הבוקר פתחתי את העיתון שלי. חצי מהמילים לא היו שם!' },
  { w: 'cow', m: 'oops', t: 'Yesterday I to the market and I some flowers!', he: 'אתמול אני לשוק ואני כמה פרחים!' },
  { w: 'coco', m: 'thinking', t: 'Daisy, something is missing. Did you go, or did you dance there?', he: 'דייזי, משהו חסר. הלכת לשם, או רקדת שם?' },
  { q: 'Help Daisy: "Yesterday I ____ to the market."', he: 'עזרו לדייזי: ״Yesterday I ____ to the market.״', o: ['went', 'go', 'going'], a: 0 },
  { clue: 'mouth', t: 'Somebody took all the verbs. Nobody can say what they did!', he: 'מישהו לקח את כל הפעלים. אף אחד לא יכול להגיד מה הוא עשה!' },
  { w: 'turtle', m: 'thinking', t: 'Last night I a strange noise. I out of the window.', he: 'אתמול בלילה אני רעש מוזר. אני מהחלון.' },
  { q: 'Help Shelly: "I ____ a strange noise."', he: 'עזרו לצב: ״I ____ a strange noise.״', o: ['heard', 'ate', 'drove'], a: 0 },
  { clue: 'window', t: 'Shelly saw somebody with a big net. He was short and round.', he: 'הצב ראה מישהו עם רשת גדולה. הוא היה נמוך ועגול.' },
  { w: 'giraffe', m: 'happy', t: 'Me, short? I the tallest in town! My head always in the clouds!', he: 'אני, נמוכה? אני הכי גבוהה בעיר! הראש שלי תמיד בעננים!' },
  { w: 'monster', m: 'thinking', t: 'I my homework last night. My mum me. Really!', he: 'אני שיעורי בית אתמול בלילה. אימא שלי אותי. באמת!' },
  { w: 'grumble', m: 'happy', t: 'I caught nothing. I ran nowhere. I hid nothing under my bed.', he: 'לא תפסתי כלום. לא רצתי לשום מקום. לא החבאתי כלום מתחת למיטה.' },
  { q: 'What is strange about Grumble?', he: 'מה מוזר אצל גראמבל?', o: ['He still has all his verbs.', 'He is taller than the giraffe.', 'He speaks very quietly.'], a: 0 },
  { clue: 'bed', t: 'Something under Grumble\'s bed jumped, danced and laughed.', he: 'משהו מתחת למיטה של גראמבל קפץ, רקד וצחק.' },
  { who: 'Who caught the verbs?', he: 'מי תפס את הפעלים?', o: ['giraffe', 'grumble', 'monster'], a: 1,
    why: { giraffe: 'The thief was short. Zuri is the tallest in town!', monster: 'Fizz lost his verbs too.' } }],
 end: [
  { w: 'grumble', m: 'oops', t: 'They ran, they jumped, they never stopped! I didn\'t sleep all night!', he: 'הם רצו, הם קפצו, הם לא הפסיקו! לא ישנתי כל הלילה!' },
  { w: 'coco', m: 'laugh', t: 'Of course! Verbs are doing words. They never sit still!', he: 'ברור! פעלים הם מילים של עשייה. הם אף פעם לא יושבים בשקט!' },
  { w: 'cow', m: 'celebrate', t: 'I went, I bought, I came home! Oh, that feels better.', he: 'הלכתי, קניתי, חזרתי הביתה! אה, ככה הרבה יותר טוב.' },
  { w: 'coco', m: 'celebrate', t: 'I came, I saw, I had lunch. Case closed!', he: 'באתי, ראיתי, אכלתי צהריים. התיק סגור!' }] },

{ id: 'a2-3', t: 'The Ghost Upstairs', he: 'רוח הרפאים בקומה העליונה', p: 'home', s: [
  { w: 'cat', m: 'oops', t: 'Chacho, come quickly! There is a ghost in my house!', he: 'צ׳אצ׳ו, בוא מהר! יש רוח רפאים בבית שלי!' },
  { w: 'coco', m: 'surprised', t: 'A ghost? I\'m not afraid. I\'m only standing behind you because it\'s warmer.', he: 'רוח רפאים? אני לא מפחד. אני עומד מאחוריך רק כי כאן חם יותר.' },
  { w: 'cat', m: 'thinking', t: 'I invited my friends to sleep here. At midnight we heard a noise: "Hic!"', he: 'הזמנתי חברים לישון כאן. בחצות שמענו רעש: ״היק!״' },
  { q: 'When did they hear the noise?', he: 'מתי הם שמעו את הרעש?', o: ['at midnight', 'before dinner', 'in the morning'], a: 0 },
  { clue: 'cup', t: 'I found nine empty cups in the kitchen. Ghosts don\'t drink water.', he: 'מצאתי תשע כוסות ריקות במטבח. רוחות רפאים לא שותות מים.' },
  { w: 'cat', m: 'oops', t: 'And every time it said "hic", the whole floor moved!', he: 'וכל פעם שהיא אמרה ״היק״, כל הרצפה זזה!' },
  { clue: 'foot', t: 'The floor moved. So our ghost is heavier than a cat.', he: 'הרצפה זזה. אז רוח הרפאים שלנו כבדה יותר מחתול.' },
  { q: 'Why does Chacho think the ghost is heavy?', he: 'למה צ׳אצ׳ו חושב שרוח הרפאים כבדה?', o: ['The floor moved.', 'The door was open.', 'The lights went out.'], a: 0 },
  { w: 'fawn', m: 'sleepy', t: 'I slept in the living room. I\'m so light that my bed thinks it\'s empty.', he: 'ישנתי בסלון. אני כל כך קלה שהמיטה שלי חושבת שהיא ריקה.' },
  { w: 'sheep', m: 'sleepy', t: 'I couldn\'t sleep, so I counted sheep. There was only one. Me.', he: 'לא הצלחתי לישון, אז ספרתי כבשים. הייתה רק אחת. אני.' },
  { w: 'elephant', m: 'oops', t: 'I didn\'t hear... hic! I didn\'t hear anything... hic!', he: 'לא שמעתי... היק! לא שמעתי כלום... היק!' },
  { q: 'What did the sheep do at night?', he: 'מה הכבשה עשתה בלילה?', o: ['She counted sheep.', 'She drank water.', 'She looked for the ghost.'], a: 0 },
  { clue: 'bed', t: 'There is a white sheet on the stairs. It is as big as a tent!', he: 'יש סדין לבן על המדרגות. הוא גדול כמו אוהל!' },
  { who: 'Who is the ghost?', he: 'מי רוח הרפאים?', o: ['fawn', 'elephant', 'sheep'], a: 1,
    why: { fawn: 'Fern is very light. The floor didn\'t move for her.', sheep: 'Cloud doesn\'t have the hiccups, and that sheet is much too big for her.' } }],
 end: [
  { w: 'elephant', m: 'oops', t: 'I ate dinner too fast and I got the hiccups. I drank nine cups of water!', he: 'אכלתי ארוחת ערב מהר מדי ונהיו לי שיהוקים. שתיתי תשע כוסות מים!' },
  { w: 'elephant', m: 'sleepy', t: 'Then I was cold, so I walked around in my sheet.', he: 'אחר כך היה לי קר, אז הסתובבתי בתוך הסדין שלי.' },
  { w: 'coco', m: 'shout', t: 'BOO! There. Are your hiccups gone?', he: 'בו! זהו. השיהוקים עברו?' },
  { w: 'elephant', m: 'celebrate', t: 'Yes! No more hiccups! Thank you, Detective!', he: 'כן! אין יותר שיהוקים! תודה, בלש!' },
  { w: 'coco', m: 'oops', t: 'You\'re welcome. Case... hic! Case closed!', he: 'בבקשה. התיק... היק! התיק סגור!' }] },

{ id: 'a2-4', t: 'Half a Speech', he: 'חצי נאום', p: 'town', s: [
  { w: 'coco', m: 'happy', t: 'Today is the biggest party of the year, so I wrote a long speech for it.', he: 'היום המסיבה הגדולה ביותר של השנה, אז כתבתי לכבודה נאום ארוך.' },
  { w: 'coco', m: 'surprised', t: 'Last night I put it next to my bed. But this morning there was only half a page!', he: 'אתמול בלילה שמתי אותו ליד המיטה שלי. אבל הבוקר היה שם רק חצי דף!' },
  { w: 'lion', m: 'oops', t: 'It was Grumble! He always steals words. Everybody knows that.', he: 'זה היה גראמבל! הוא תמיד גונב מילים. כולם יודעים את זה.' },
  { q: 'Where was the speech last night?', he: 'איפה היה הנאום אתמול בלילה?', o: ['next to Chacho\'s bed', 'in Grumble\'s bag', 'at the party'], a: 0 },
  { w: 'grumble', m: 'oops', t: 'It wasn\'t me! I stopped stealing words. I borrow them from the library now.', he: 'זה לא הייתי אני! הפסקתי לגנוב מילים. עכשיו אני לוקח אותן בהשאלה מהספרייה.' },
  { w: 'coco', m: 'thinking', p: 'home', t: 'A good detective doesn\'t guess. A good detective looks for clues.', he: 'בלש טוב לא מנחש. בלש טוב מחפש רמזים.' },
  { clue: 'bread', t: 'There were cracker crumbs on the paper. Somebody was hungry.', he: 'היו פירורי קרקר על הדף. מישהו היה רעב.' },
  { q: 'What was on the paper?', he: 'מה היה על הדף?', o: ['crumbs', 'water', 'purple paint'], a: 0 },
  { clue: 'door', t: 'My door was locked from the inside. Nobody came in, and nobody went out.', he: 'הדלת שלי הייתה נעולה מבפנים. אף אחד לא נכנס ואף אחד לא יצא.' },
  { w: 'lion', m: 'thinking', t: 'I was at the hairdresser\'s until late. And I don\'t eat crackers.', he: 'הייתי אצל הספר עד מאוחר. ואני לא אוכל קרקרים.' },
  { w: 'grumble', m: 'happy', t: 'Last night I was at the library with Fern. We read a book about friends.', he: 'אתמול בלילה הייתי בספרייה עם פרן. קראנו ספר על חברים.' },
  { q: 'Where was Grumble last night?', he: 'איפה היה גראמבל אתמול בלילה?', o: ['at the library', 'at the hairdresser\'s', 'in Chacho\'s room'], a: 0 },
  { clue: 'parrot', t: 'And there was a red feather on the paper. A red feather? Oh. Oh no.', he: 'והייתה נוצה אדומה על הדף. נוצה אדומה? אוי. אוי לא.' },
  { who: 'Who ate the speech?', he: 'מי אכל את הנאום?', o: ['grumble', 'lion', 'coco'], a: 2,
    why: { grumble: 'Grumble was at the library. And the door was locked!', lion: 'Leo doesn\'t eat crackers, and he has no feathers.' } }],
 end: [
  { w: 'coco', m: 'shy', t: 'It was me! I dreamed about a giant cracker, and I ate it in my sleep.', he: 'זה הייתי אני! חלמתי על קרקר ענק, ואכלתי אותו מתוך שינה.' },
  { w: 'lion', m: 'oops', t: 'Grumble, I\'m sorry. I was wrong about you.', he: 'גראמבל, אני מצטער. טעיתי לגביך.' },
  { w: 'grumble', m: 'happy', t: 'That\'s OK. Chacho, I know a lot of words. Can I help you write a new speech?', he: 'זה בסדר. צ׳אצ׳ו, אני מכיר הרבה מילים. אפשר לעזור לך לכתוב נאום חדש?' },
  { w: 'coco', m: 'celebrate', t: 'The new speech had three words: "Friends are great!" Case closed!', he: 'בנאום החדש היו שלוש מילים: Friends are great! התיק סגור!' }] }
]
};

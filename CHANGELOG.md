# Changelog

Notable changes per version. Older versions (before 1.7.0) are in the git history.

## 1.23.0

- 🌐 **The settings screen in 14 languages** – the **🌐 Language** box at the top of the settings now has 🇺🇸 English (the default), 🇮🇱 עברית, 🇸🇦 العربية, 🇫🇷 Français, 🇩🇪 Deutsch, 🇪🇸 Español, 🇧🇷 Português, 🇷🇺 Русский, 🇺🇦 Українська, 🇬🇷 Ελληνικά, 🇬🇪 ქართული, 🇮🇳 हिन्दी, 🇨🇳 中文 and 🇯🇵 日本語. Every text, setting and help line is translated; Hebrew and Arabic are shown right-to-left. English and Hebrew also set the language of the names the plugin makes up, as before; the other languages change only the settings screen, so your accessories, names and automations stay exactly as they are.

- 🌐 **מסך ההגדרות ב‑14 שפות** – בתיבה **🌐 Language / שפה** שבראש ההגדרות יש עכשיו 🇺🇸 English (ברירת המחדל), 🇮🇱 עברית, 🇸🇦 العربية, 🇫🇷 Français, 🇩🇪 Deutsch, 🇪🇸 Español, 🇧🇷 Português, 🇷🇺 Русский, 🇺🇦 Українська, 🇬🇷 Ελληνικά, 🇬🇪 ქართული, 🇮🇳 हिन्दी, 🇨🇳 中文 ו‑🇯🇵 日本語. כל הטקסטים, ההגדרות והסברים מתורגמים; עברית וערבית מוצגות מימין לשמאל. אנגלית ועברית קובעות גם את שפת השמות שהפלאגין יוצר, כמו קודם; שאר השפות משנות רק את מסך ההגדרות, כך שהאביזרים, השמות והאוטומציות נשארים בדיוק כמו שהם.

## 1.22.2

- 📢 **A bigger WhatsApp channel banner** – the **Apple Home Israel WhatsApp channel** is now big at the very top of the settings screen and the guide, and every link has its network's own logo: WhatsApp, Facebook, Telegram, Instagram and TikTok. Nothing changes in how the plugin works.
- 📢 **באנר גדול לערוץ הוואטסאפ** – **ערוץ הוואטסאפ של בית חכם – Apple Home Israel** מופיע עכשיו בגדול בראש מסך ההגדרות והמדריך, וליד כל קישור יש את הסמל של הרשת: וואטסאפ, פייסבוק, טלגרם, אינסטגרם וטיקטוק. בפעולת הפלאגין לא השתנה כלום.

## 1.22.1

- 🛠️ **Fixed: the settings screen said "not logged in"** after 1.22.0, for every user: it did not read the new per-map room list. It reads both the old and the new list now (also for the map picture in the settings).
- 🏠 **The first start after the update keeps your rooms** – a robot with several maps (floors) that has another floor loaded at that start keeps the rooms saved before: they stay in Apple Home with their automations, and are cleaned again once Homebridge has started with the robot on their floor (until then, turning one on does nothing and the log says why).
- 🏠 **Turning a room off while its floor's map loads** now calls the clean off.
- 🏠 **When a robot with several maps does not say which one is loaded**, nothing is saved and no room is cleaned, with a clear message in the log (a room number could be one of another floor). Robots with one map are not affected.

- 🛠️ **תוקן: מסך ההגדרות הציג "לא מחובר"** אחרי 1.22.0, לכל המשתמשים: הוא לא קרא את רשימת החדרים החדשה, לפי מפה. עכשיו הוא קורא גם את הישנה וגם את החדשה (גם לתמונת המפה בהגדרות).
- 🏠 **ההפעלה הראשונה אחרי העדכון שומרת את החדרים** – רובוט עם כמה מפות (קומות) שבאותה הפעלה טעונה בו קומה אחרת שומר את החדרים שנשמרו קודם: הם נשארים באפליקציית הבית עם האוטומציות שלהם, וחוזרים לנקות אחרי ש‑Homebridge עלה פעם אחת כשהרובוט בקומה שלהם (עד אז הפעלה שלהם לא עושה כלום, ובלוג כתוב למה).
- 🏠 **כיבוי חדר בזמן שהמפה של הקומה שלו נטענת** מבטל עכשיו את הניקוי.
- 🏠 **כשרובוט עם כמה מפות לא מדווח איזו מהן טעונה**, לא נשמר כלום ואף חדר לא מנוקה, עם הודעה ברורה בלוג (מספר חדר יכול להיות של קומה אחרת). רובוטים עם מפה אחת לא מושפעים.

## 1.22.0

- 🏠 **Robots with several maps (floors)** – the robot only tells the rooms of the map it has loaded. Until now, when Homebridge started while the robot was on another floor, the rooms of the first floor were removed from Apple Home, with their automations. Now the rooms of each map are saved, and a room is removed only when it is gone from its own map (or its map is deleted on the robot). Each room fan now belongs to its map: a room of another floor loads its map first and then cleans, so the right room is cleaned even when both floors use the same room number. A room name used on both floors gets the floor's name, e.g. "Living room (Upstairs)". The robot vacuum tile shows the rooms of the map loaded when Homebridge started, and loads that map before a room clean. With a single map nothing changes: same accessories, same automations.
- 🏠 **רובוטים עם כמה מפות (קומות)** – הרובוט מוסר רק את החדרים של המפה הטעונה בו. עד עכשיו, כש‑Homebridge עלה בזמן שהרובוט היה בקומה אחרת, החדרים של הקומה הראשונה נמחקו מאפליקציית הבית, יחד עם האוטומציות שלהם. עכשיו החדרים של כל מפה נשמרים, וחדר נמחק רק כשהוא נעלם מהמפה שלו (או כשהמפה שלו נמחקה ברובוט). כל מאוורר חדר שייך עכשיו למפה שלו: חדר של קומה אחרת טוען קודם את המפה שלו ורק אז מנקה, כך שהחדר הנכון מנוקה גם כששתי הקומות משתמשות באותו מספר חדר. שם חדר שקיים בשתי הקומות מקבל את שם הקומה, לדוגמה "סלון (קומה עליונה)". אריח השואב מציג את החדרים של המפה שהייתה טעונה כש‑Homebridge עלה, וטוען אותה לפני ניקוי חדרים. עם מפה אחת לא משתנה כלום: אותם אביזרים, אותן אוטומציות.

## 1.21.3

- 📢 **A new look for the community links** – a fresh banner at the top of the settings screen and in the guide, led by the **Apple Home Israel WhatsApp channel** (new plugins and updates are posted there first), plus the WhatsApp community, the Facebook group and page, and Telegram. Nothing changes in how the plugin works.
- 📢 **עיצוב חדש לקישורי הקהילה** – באנר חדש בראש מסך ההגדרות ובמדריך, ובמרכזו **ערוץ הוואטסאפ של בית חכם – Apple Home Israel** (פלאגינים חדשים ועדכונים מתפרסמים שם קודם), ולצידו הקהילה בוואטסאפ, הקבוצה והדף בפייסבוק והטלגרם. בפעולת הפלאגין לא השתנה כלום.

## 1.21.2

- 📰 **What's new, right in the settings screen** – after every update, the settings screen shows a "What's new" box with the latest changes in English and Hebrew. The release notes in Homebridge UI now also carry the links to the Apple Home Israel WhatsApp community and channel. Nothing changes in how the plugin works.
- 📰 **מה חדש – ישר במסך ההגדרות** – אחרי כל עדכון מופיעה במסך ההגדרות תיבת "מה חדש" עם השינויים האחרונים, באנגלית ובעברית. גם הערות העדכון ב‑Homebridge UI כוללות עכשיו את הקישורים לקהילה ולערוץ של בית חכם – Apple Home Israel בוואטסאפ. בפעולת הפלאגין לא השתנה כלום.

## 1.21.1

- 💬 **Join the Apple Home Israel community on WhatsApp** – links to the WhatsApp community and channel now appear at the top of the settings screen and in the guide. Get help with setup, ask questions and be the first to hear about new plugins and updates. Nothing changes in how the plugin works.
- 💬 **הצטרפו לקהילת בית חכם – Apple Home Israel בוואטסאפ** – קישורים לקהילה ולערוץ בוואטסאפ מופיעים עכשיו בראש מסך ההגדרות ובמדריך. מקבלים עזרה בהתקנה, שואלים שאלות ושומעים ראשונים על פלאגינים חדשים ועדכונים. בפעולת הפלאגין לא השתנה כלום.

## 1.21.0

- **New: "clean finished" sensor** (`finishedSensor`): a contact sensor for each robot that opens for a minute when a clean ends on its own and the robot heads back to its dock. Use it for "the robot finished" announcements: pausing in the middle (for example to empty the bin) does not open it, nor a clean you stopped yourself. The cleaning sensor closes on a pause too, so it announced "finished" when you only paused. Off until turned on in the settings ("More for each robot")

- **חדש: חיישן "סיים לנקות"** (`finishedSensor`): חיישן מגע לכל רובוט שנפתח לדקה כשניקוי מסתיים מעצמו והרובוט חוזר לעמדה. מתאים להכרזה "השואב סיים לנקות": השהיה באמצע (למשל לריקון המיכל) לא פותחת אותו, וגם לא ניקוי שעצרת בעצמך. חיישן הניקוי נסגר גם בהשהיה, ולכן הוא הכריז "סיים" גם כשרק עצרת לרגע. כבוי עד שמפעילים אותו בהגדרות ("עוד לכל רובוט")

## 1.20.3

- ✅ **Node.js 26 support** – the plugin is now marked compatible with Node 26 in Homebridge UI. No code changes.
- ✅ **תמיכה ב‑Node.js 26** – הפלאגין מסומן עכשיו כתואם ל‑Node 26 ב‑Homebridge UI. אין שינוי בקוד, והעדכון בטוח לחלוטין.

## 1.20.2

- **Fixed: the "dock not found" sensor did not open when the S8 could not find its dock.** The S8 tells this only to the Roborock app, with no error in the status the plugin reads. The sensor now also opens when the robot was on its way to the dock and stopped short (sleeping, idle or in error, off the dock), and closes once it is on the dock or cleaning again. The log says the state and error it stopped with

- **תוקן: חיישן "לא מוצא עגינה" לא נפתח כשה-S8 לא מצא את עמדת הטעינה.** ה-S8 מדווח על כך רק לאפליקציית Roborock, בלי תקלה בסטטוס שהפלאגין קורא. עכשיו החיישן נפתח גם כשהשואב היה בדרך לעמדה ונעצר לפני שהגיע (במצב שינה, המתנה או תקלה, מחוץ לעמדה), ונסגר כשהוא בעמדה או מנקה שוב. בלוג נכתב באיזה מצב ובאיזו תקלה הוא נעצר

## 1.20.1

- **Fixed: the "go to dock" switch stopped the robot but did not send it home.** Right after a stop the robot refuses "go to the dock" for a moment; the switch now waits and asks again, and checks a few seconds later that the robot really set off (if not, it asks once more). The switch also answers Apple Home at once

- **תוקן: מתג "חזור לעגינה" עצר את השואב אבל לא החזיר אותו לעמדה.** מיד אחרי עצירה השואב מסרב לפקודת "חזור לעגינה" לרגע; עכשיו המתג מחכה ומבקש שוב, ובודק כמה שניות אחר כך שהשואב באמת יצא לדרך (ואם לא, מבקש שוב). המתג גם עונה לאפליקציית הבית מיד

## 1.20.0

- **New: "stuck in this room" sensors** (`stuckRoomSensors`): one contact sensor for each room, e.g. "S8 Stuck in Kitchen". It opens when the robot gets stuck in that room and closes when it is free again, so the notification tells you where to go. The room is read from where the map puts the robot. Off until turned on in the settings ("More for each robot")

- **חדש: חיישני "תקוע בחדר"** (`stuckRoomSensors`): חיישן מגע לכל חדר, לדוגמה "S8 תקוע במטבח". הוא נפתח כשהרובוט נתקע בחדר הזה ונסגר כשהוא משתחרר, כך שההתראה אומרת לאן ללכת. החדר נקבע לפי המיקום של הרובוט במפה. כבוי עד שמפעילים אותו בהגדרות ("עוד לכל רובוט")

## 1.19.0

- **New: "go to dock" switch** (`homeSwitch`): a button for each robot. Turn it on and the robot goes back to its dock from wherever it is (a clean going on is ended). If it is on the dock already, or on its way there, nothing happens. It turns itself off after a second. Off until turned on in the settings ("More for each robot")

- **חדש: מתג "חזור לעגינה"** (`homeSwitch`): כפתור לכל רובוט. מדליקים אותו והרובוט חוזר לעמדת הטעינה מכל מקום שהוא נמצא (ניקוי שמתבצע מסתיים). אם הוא כבר בעמדה או בדרך אליה, לא קורה כלום. המתג נכבה לבד אחרי שנייה. כבוי עד שמפעילים אותו בהגדרות ("עוד לכל רובוט")

## 1.18.0

- **New: mopping sensor** (`moppingSensor`): a contact sensor for each robot that is open while the robot is mopping (cleaning with the water on and the mop in place, also while it washes the mop in the middle of a clean) and closed otherwise. A vacuum-only clean opens only the cleaning sensor. Off until turned on in the settings, next to the cleaning sensor
- Reminder: the **cleaning sensor** (`cleaningSensor`, "S8 Cleaning") shows when the robot is cleaning; turn it on in the same place

- **חדש: חיישן שטיפה** (`moppingSensor`): חיישן מגע לכל רובוט, פתוח כשהרובוט שוטף (מנקה עם מים והמגב במקום, וגם כשהוא שוטף את המגב באמצע ניקוי) וסגור בכל מצב אחר. ניקוי בשאיבה בלבד פותח רק את חיישן הניקוי. כבוי עד שמפעילים אותו בהגדרות, ליד חיישן הניקוי
- תזכורת: **חיישן הניקוי** (`cleaningSensor`, "S8 מנקה") מראה מתי הרובוט מנקה; מפעילים אותו באותו מקום

## 1.17.0

Three new sensors for each robot, each off until turned on in the settings ("More for each robot"):

- **Robot stuck** (`stuckSensor`): opens only while the robot is stuck where it is (trapped, wheels lifted or jammed, brush jammed, bumper stuck, tilted)
- **Dock not found** (`dockSensor`): opens only while the robot cannot find or reach its dock
- **Clean not finished** (`incompleteSensor`): opens when a clean ends before it was finished, for example a room the robot could not reach; closes when the next clean starts. A clean you stopped yourself does not open it

Turn on the sensor's notifications in Apple Home to get an alert on your phone.

שלושה חיישנים חדשים לכל רובוט, כל אחד כבוי עד שמפעילים אותו בהגדרות ("עוד לכל רובוט"):

- **השואב תקוע** (`stuckSensor`): נפתח רק כשהשואב תקוע במקום (לכוד, גלגלים מורמים או תקועים, מברשת תקועה, פגוש תקוע, מוטה)
- **לא מוצא עגינה** (`dockSensor`): נפתח רק כשהשואב לא מוצא את עמדת הטעינה או לא מצליח להגיע אליה
- **ניקוי לא הושלם** (`incompleteSensor`): נפתח כשניקוי הסתיים לפני שהושלם, למשל חדר שהשואב לא הצליח להגיע אליו; נסגר כשהניקוי הבא מתחיל. ניקוי שעצרת בעצמך לא פותח אותו

כדי לקבל התראה בטלפון, מפעילים את ההתראות של החיישן באפליקציית הבית.

## 1.16.1

- New versions are published to npm straight from GitHub (verified, with provenance). Nothing changes in the plugin itself.
- גרסאות חדשות מתפרסמות ל‑npm ישירות מ‑GitHub (מאומת, עם מקור מוצהר). בפלאגין עצמו לא השתנה כלום.

## 1.16.0

More for each robot, each off until turned on in the settings:

- spot clean fan (`spotClean`): cleans around the robot, the slider sets the suction
- maintenance (`maintenance`): life left of the main brush, side brush, filter and sensors, with reset, and a sensor that opens when one is due
- error sensor (`errorSensor`): opens while the robot is stuck or in error; the error is written in the log
- Do Not Disturb switch (`dndSwitch`)
- volume slider (`volumeSlider`)

## 1.15.1

- the child lock on the robot vacuum now really starts: its link to the vacuum's Matter node is started with the vacuum (matter.js left it waiting); a warning is written if it ever does not start

## 1.15.0

- `vacuumChildLock`: the child lock on the robot vacuum in Apple Home (Locked / Unlocked), through the "local config disabled" attribute of the vacuum's Matter node, as robot vacuums with their own Matter have it; kept in step with the child lock switch and the Roborock app; off by default. Shows after the bridge has been restarted twice.

## 1.14.1

- the experimental child lock on the robot vacuum is removed again: Apple Home showed the keypad lockout's cluster as a temperature unit ("physical display"), not as a child lock; the child lock switch stays as it was

## 1.14.0

- experimental: `vacuumChildLock` puts the robot's child lock on the robot vacuum in Apple Home (Locked / Unlocked), kept in step with the child lock switch; off by default
- the child lock is read once per robot and shared by the switch and the vacuum

## 1.13.9

- the rooms done in a clean in progress are kept on disk: after a restart of Homebridge (an update, a crash) in the middle of a clean, they are shown done again in Apple Home when the robot is still in the same clean
- going on after being sent home is recognised only from the robot's own way home with its clean time known, so "send to dock" from Home and a new clean started on the way home stay as before

## 1.13.8

- a clean sent home in the middle (the home button on the robot, the Roborock app) and told to go on before it reached the dock keeps its progress: the rooms already done stay done in Apple Home, instead of starting over as a new clean

## 1.13.7

- the vacuum's battery refresh keeps the percentage unknown for 12 seconds before the real value, so Matter reports both steps to Apple Home; each refresh is written in the log

## 1.13.6

- the vacuum's battery percentage in Apple Home is refreshed every 5 percent (at most every 10 minutes), not only after a restart

## 1.13.5

- settings schema: required fields listed the JSON Schema way; keywords declare HAP and Matter support; ffmpeg from ffmpeg-for-homebridge found without loading that package

## 1.13.4

- donation link (PayPal)

## 1.13.3

- the vacuum's rooms survive a stop on the dock to charge in the middle of a clean: rooms done stay done, and the clean goes on from there

## 1.13.2

- plugin icon, changelog, supported Node.js versions listed

## 1.13.1

- a room counts only after the robot stayed in it

## 1.13.0

- the vacuum's room line follows the robot on the map

## 1.12.1

- docs - no "Externals Only (Matter)" in Homebridge 2.4; explain the empty Matter bridge

## 1.12.0

- optional child lock switch

## 1.11.0

- optional cleaning, returning and stopped sensors

## 1.10.1

- map camera - larger status line; lightning bolt on the battery while on the dock

## 1.10.0

- map camera - late maps shown at once, faster retries while cleaning, fresh cloud identity

## 1.9.9

- map camera - reconnect to the cloud after a long run of missing maps; say why maps fail

## 1.9.8

- a room clean is sent again without its passes only when the robot refuses them

## 1.9.7

- map camera - a map that does not come over the home network opens the connection afresh

## 1.9.6

- robot vacuum - battery re-sent once per start again

## 1.9.5

- robot vacuum - the battery percentage follows the robot

## 1.9.4

- say where ffmpeg comes from and that nothing else is needed

## 1.9.3

- robot vacuum - a clean started from a fan or the app shows its own rooms

## 1.9.2

- robot vacuum - the battery percentage is re-sent once after every start

## 1.9.1

- robot vacuum publishes on Homebridge 2.4.0; the map no longer gets stuck

## 1.9.0

- the robot as a robot vacuum in Apple Home (Matter)

## 1.8.2

- map camera - a patch seen through a window is left out too; carpets are remembered

## 1.8.1

- map camera - leave out floor beyond a virtual wall; no "0 m²"

## 1.8.0

- map camera - the robot's live map as a camera in Apple Home

## 1.7.6

- read the map while the Roborock app is open, ask more often, ignore a robot that stands still

## 1.7.5

- a fan showing an outside clean shows the robot's real suction

## 1.7.4

- keep asking for the map for a few minutes

## 1.7.3

- log every step of recognising an outside clean, retry sending the robot to the dock

## 1.7.2

- ask for the live map under an endpoint of our own, say why when no map comes

## 1.7.1

- notice cleans started outside Apple Home within seconds

## 1.7.0

- show cleans started outside Apple Home, Hebrew settings page


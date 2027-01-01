# רשת חברתית מאובטחת לעורכי דין: LawyerBook

משימת גמר: רשת חברתית לעורכי דין עם פוסטים, צ'אט והתראות בזמן אמת, עוזר כתיבה מבוסס Gemini ושכבות אבטחה.

- האתר: https://lawyerbook.netlify.app
- השרת: https://lawyerbook-api.onrender.com ([בדיקת תקינות](https://lawyerbook-api.onrender.com/api/health))

## איך לנסות

1. נכנסים לאתר ולוחצים "התחברות עם Google", או נרשמים עם כל כתובת אימייל וסיסמה של 8 תווים לפחות. בהרשמה לא נשלח אימייל.
2. כדי לבדוק מעקב, צ'אט והתראות, פותחים משתמש שני בחלון פרטי.
3. עמוד הניהול מוצג רק למשתמש בתפקיד מנהל.

השרת רץ בתוכנית החינמית של Render ונרדם כשאין בו שימוש, לכן הבקשה הראשונה יכולה לקחת כדקה.

## מה יש באתר

- **משתמשים:** הרשמה והתחברות, תפקידי `user` ו־`admin`, פרופיל עם תמונה ותיאור, מעקב וחיפוש לפי שם.
- **פוסטים:** טקסט ותמונה, עריכה ומחיקה לבעלים בלבד, פיד של מי שעוקבים אחריו מהחדש לישן, לייקים ותגובות.
- **זמן אמת:** התראות קופצות וצ'אט פרטי עם חיווי הקלדה, סימון מי מחובר ומונה הודעות שלא נקראו.
- **בינה מלאכותית:** טקסט מתוך תמונה, פוסט מרעיון, שיפור טקסט בשלושה סגנונות, האשטגים ובדיקת תוכן פוגעני לפני פרסום.
- **ניהול:** מחיקת פוסטים, חסימת משתמשים וצפייה בתוכן שנחסם.
- **בונוסים:** כניסה עם Google, תיאור פרופיל והצעת תגובה ב־AI, יצירת תמונה מטקסט, גלילה אינסופית, בדיקות ופריסה אוטומטיות.

האתר מותאם למחשב ולטלפון.

## טכנולוגיות

<div dir="rtl">

| חלק | כלים |
|---|---|
| אתר | React (Vite) |
| שרת | Node.js + Express, Socket.IO |
| מסד נתונים | MongoDB + Mongoose |
| אבטחה | bcrypt, JWT, helmet |
| שירותים חיצוניים | Gemini, Cloudinary |
| בדיקות | Jest + supertest |
| אירוח | Netlify (האתר), Render (השרת) |

</div>

## הרצה מקומית

דרושים Node.js 22 ומעלה, ומסד MongoDB: מקומי או חשבון Atlas.

### שרת

```bash
cd server
npm install
cp .env.example .env
```

לפני ההרצה פותחים את `server/.env` וממלאים את `JWT_SECRET` (בלעדיו השרת לא עולה). ליצירת מחרוזת אקראית:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

ברירת המחדל ב־`MONGO_URI` היא מסד מקומי. עבור Atlas מחליפים אותה בכתובת החיבור. אחר כך מריצים:

```bash
npm run dev
```

### אתר

בחלון טרמינל נוסף:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

ופותחים בדפדפן: http://localhost:5173

### הגדרת מנהל

אחרי שנרשמים באתר, מריצים מתוך `server`:

```bash
npm run make-admin -- you@example.com
```

## משתני סביבה

### שרת: הקובץ `server/.env`

<div dir="rtl">

| משתנה | מתי נדרש | הסבר |
|---|---|---|
| `MONGO_URI` | תמיד | כתובת מסד הנתונים |
| `JWT_SECRET` | תמיד | מחרוזת אקראית ארוכה לחתימת הטוקנים |
| `CLIENT_URL` | תמיד | הכתובת היחידה שה־CORS מאשר (כתובת האתר, ללא לוכסן בסוף) |
| `JWT_EXPIRES_IN` | רשות | תוקף הטוקן, ברירת המחדל יום אחד (`1d`) |
| `PORT` | רשות | ברירת המחדל `5050` |
| `GEMINI_API_KEY` | באתר החי | עוזר הכתיבה ובדיקת התוכן |
| `GEMINI_MODEL` | רשות | ברירת המחדל `gemini-flash-lite-latest` |
| `CLOUDINARY_CLOUD_NAME` | באתר החי | אחסון התמונות |
| `CLOUDINARY_API_KEY` | באתר החי | אחסון התמונות |
| `CLOUDINARY_API_SECRET` | באתר החי | אחסון התמונות |
| `POLLINATIONS_KEY` | רשות | יצירת תמונות. ללא מפתח הקצב מוגבל |
| `FIREBASE_PROJECT_ID` | לכניסה עם Google | מזהה הפרויקט ב־Firebase |

</div>

בפיתוח, ללא מפתח Gemini התוכן לא נבדק, וללא Cloudinary התמונות נשמרות בתיקייה `server/uploads`.
בייצור (`NODE_ENV=production`), ללא Gemini שום תוכן לא מתפרסם, וללא Cloudinary אי אפשר להעלות תמונות.

### אתר: הקובץ `client/.env`

<div dir="rtl">

| משתנה | הסבר |
|---|---|
| `VITE_API_URL` | כתובת השרת |
| `VITE_FIREBASE_API_KEY` | כניסה עם Google בלבד |
| `VITE_FIREBASE_AUTH_DOMAIN` | כניסה עם Google בלבד |
| `VITE_FIREBASE_PROJECT_ID` | כניסה עם Google בלבד |

</div>

## בדיקות

```bash
cd server
npm test
```

יש 16 בדיקות בשרת, רובן בדיקות אבטחה. הן רצות על מסד נתונים זמני, ובהרצה הראשונה MongoDB יורד אוטומטית.

בכל העלאה GitHub Actions מריץ את הבדיקות ובונה את האתר.

## שכבות האבטחה

הנתיבים בטבלה נמצאים בתוך `server/src`.

<div dir="rtl">

| מספר | דרישה | איפה בקוד |
|---|---|---|
| 1 | סיסמאות מוצפנות ב־bcrypt ולא מוחזרות מהשרת | `routes/auth.js`, `models.js` |
| 2 | לטוקן יש זמן תפוגה | `middleware.js` (`signToken`) |
| 3 | כל נתיב פרטי בודק את הטוקן | `middleware.js` (`auth`) |
| 4 | עריכה ומחיקה רק לבעלים | `routes/posts.js` (`findOwnPost`) |
| 5 | בדיקת קלט בשרת | `middleware.js` (`clean`, `validId`) |
| 6 | חסימת קוד זדוני: הסרת תגיות, ו־React מקודד את הפלט | `middleware.js` (`clean`) |
| 7 | עד 5 ניסיונות התחברות כושלים ברבע שעה ועד 5 פוסטים בדקה | `routes/auth.js`, `routes/posts.js` |
| 8 | רק תמונות אמיתיות (לפי תוכן הקובץ), עד 5MB | `middleware.js` (`image`) |
| 9 | חיבור Socket.IO בודק את הטוקן | `socket.js` |
| 10 | שימוש ב־helmet, ו־CORS לכתובת האתר בלבד | `app.js` |
| 11 | מפתחות וסיסמאות רק בקובץ <code dir="ltr">.env</code>, שאינו ב־GitHub | <code dir="ltr">.gitignore</code> בשורש המאגר |

</div>

## העלאה לאוויר

1. **מסד הנתונים (MongoDB Atlas):** יוצרים אשכול חינמי ומעתיקים את כתובת החיבור.
2. **השרת (Render):** בוחרים New → Blueprint ואת המאגר (הקובץ `render.yaml`), וממלאים את המשתנים החסרים.
3. **האתר (Netlify):** מייבאים את המאגר עם Base directory `client`, ומגדירים את `VITE_API_URL` לכתובת השרת.
4. **חיבור ביניהם:** ב־Render מעדכנים את `CLIENT_URL` לכתובת האתר.
5. **פריסה אוטומטית:** מוסיפים ב־GitHub סוד בשם `RENDER_DEPLOY_HOOK` עם כתובת ה־Deploy Hook. אחרי העלאה ל־`main` שעברה את הבדיקות, השרת נפרס מחדש.
6. **כניסה עם Google (רשות):** מפעילים Google Sign-in ב־Firebase ומוסיפים את דומיין האתר ל־Authorized domains. מגדירים ב־Render את `FIREBASE_PROJECT_ID`, וב־Netlify את שלושת משתני `VITE_FIREBASE_` ואת `SECRETS_SCAN_OMIT_KEYS` עם השמות `VITE_FIREBASE_API_KEY` ו־`VITE_FIREBASE_AUTH_DOMAIN`, מופרדים בפסיק. אלה ערכים ציבוריים, ובלי ההגדרה סריקת הסודות של Netlify עוצרת את הבנייה. לבסוף פורסים מחדש.

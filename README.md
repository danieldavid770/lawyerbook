# LawyerBook — רשת חברתית מאובטחת לעורכי דין

פוסטים עם תמונה, פיד של מי שאתם עוקבים אחריו, לייקים ותגובות, צ'אט והתראות בזמן אמת,
עוזר כתיבה מבוסס Gemini, בדיקת תוכן פוגעני ועמוד ניהול.

**האתר:** https://lawyerbook.netlify.app
**השרת:** https://lawyerbook-api.onrender.com ([בדיקת תקינות](https://lawyerbook-api.onrender.com/api/health))

השרת רץ בתוכנית החינמית של Render ונרדם כשאין בו שימוש, לכן הבקשה הראשונה יכולה לקחת כדקה.

**טכנולוגיות:** React (Vite) · Node.js + Express · MongoDB + Mongoose · Socket.IO · bcrypt + JWT · Gemini · Cloudinary · Jest + supertest

## הרצה מקומית

דרישות: Node.js 22 ומעלה, ו־MongoDB מקומי או חשבון MongoDB Atlas.

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

בחלון טרמינל נוסף:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

האתר: http://localhost:5173

כדי להפוך משתמש רשום למנהל (מתוך `server`):

```bash
npm run make-admin -- you@example.com
```

## משתני `.env`

### שרת (`server/.env`)
| משתנה | חובה | הסבר |
|---|---|---|
| `MONGO_URI` | כן | כתובת מסד הנתונים |
| `JWT_SECRET` | כן | מחרוזת אקראית ארוכה לחתימת הטוקנים |
| `JWT_EXPIRES_IN` | לא | תוקף הטוקן, ברירת מחדל `1d` |
| `CLIENT_URL` | כן | כתובת האתר היחידה שה־CORS מאשר, בלי `/` בסוף |
| `PORT` | לא | ברירת מחדל `5050` |
| `GEMINI_API_KEY` | בייצור | עוזר הכתיבה ובדיקת התוכן |
| `GEMINI_MODEL` | לא | ברירת מחדל `gemini-flash-lite-latest` |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | בייצור | אחסון התמונות |
| `POLLINATIONS_KEY` | לא | בלי מפתח יצירת תמונות מוגבלת בקצב |
| `FIREBASE_PROJECT_ID` | לא | התחברות עם Google |

בפיתוח בלבד: בלי מפתח Gemini התוכן לא נבדק, ובלי Cloudinary התמונות נשמרות בתיקייה `server/uploads`.
בייצור (`NODE_ENV=production`) בלי Gemini שום תוכן לא מתפרסם, ובלי Cloudinary אין העלאות.

### אתר (`client/.env`)
`VITE_API_URL` — כתובת השרת. `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` — רק להתחברות עם Google.

## בדיקות

```bash
cd server && npm test
```

16 בדיקות, רובן בדיקות אבטחה. מסד הנתונים של הבדיקות זמני (בהרצה הראשונה יורד MongoDB אוטומטית).
הדגל `--experimental-vm-modules` נדרש כדי שדרייבר MongoDB יעבוד בתוך Jest.
GitHub Actions מריץ את הבדיקות ובונה את האתר בכל העלאה.
בהעלאה ל־`main`, ורק אחרי שהבדיקות עוברות, הוא גם מפעיל פריסה של השרת ב־Render.
לשם כך מגדירים במאגר סוד בשם `RENDER_DEPLOY_HOOK` עם כתובת ה־Deploy Hook של השירות.

## שכבות האבטחה

| דרישה | איפה |
|---|---|
| סיסמאות מוצפנות ב־bcrypt ולא מוחזרות | `routes/auth.js`, `models.js` (`select: false`) |
| תפוגה לטוקן, בדיקה בכל נתיב פרטי | `middleware.js` |
| רק הבעלים עורך ומוחק | `routes/posts.js` (`findOwnPost`) |
| בדיקת קלט והסרת תגיות HTML, ובנוסף React מקודד את הפלט | `middleware.js` (`clean`) |
| 5 ניסיונות התחברות כושלים ברבע שעה, 5 פוסטים בדקה | `express-rate-limit` |
| רק תמונות אמיתיות (לפי תוכן הקובץ), עד 5MB | `middleware.js` (`image`) |
| טוקן בחיבור Socket.IO, ניתוק משתמש חסום | `socket.js` |
| helmet, ו־CORS לכתובת האתר בלבד | `app.js` |
| מפתחות רק ב־`.env` | `.gitignore` |

## העלאה לאוויר

1. **MongoDB Atlas:** צרו אשכול חינמי והעתיקו את כתובת החיבור.
2. **Render:** New → Blueprint ובחירת המאגר (`render.yaml`). מלאו את המשתנים שמסומנים כחסרים.
3. **Netlify:** ייבוא המאגר, Base directory: `client`. הוסיפו `VITE_API_URL` עם כתובת ה־Render.
4. ב־Render עדכנו את `CLIENT_URL` לכתובת ה־Netlify.
5. להתחברות עם Google: ב־Firebase הפעילו Google Sign-in והוסיפו את דומיין Netlify ל־Authorized domains.

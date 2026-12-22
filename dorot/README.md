# סדר הדורות

תרשים אינטראקטיבי של חכמי ישראל משמעון הצדיק ועד סוף תקופת האמוראים.
אתר סטטי, בלי תלויות ובלי שלב בנייה מלבד הפקת קובץ הנתונים.

- `data/sages.txt`: קובץ הנתונים (חכמים וקשרים). ההסבר על המבנה נמצא בראש הקובץ.
- `build.mjs`: מפיק את `site/data.js` מתוך קובץ הנתונים. מריצים: `node dorot/build.mjs`
- `site/`: האתר עצמו (`index.html`, `style.css`, `app.js`, גופן Heebo).

הרצה מקומית: `cd dorot/site && python3 -m http.server`, ואז פותחים את http://localhost:8000
Stories and quotes: follow dorot/tools/STORY_GUIDE.md and keep dorot/tools/check_stories.py passing.

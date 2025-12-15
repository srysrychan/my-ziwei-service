/**
 * Ziwei Daily API (Production-Ready)
 * - 防止流日時區誤判（固定本地 00:00）
 * - iztro 結構防呆（避免 undefined 崩潰）
 * - 參數完整驗證
 * - n8n / AI 友善輸出
 */

const express = require('express');
const { astro } = require('iztro');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());

app.post('/daily', (req, res) => {
    try {
        /* ===============================
         * 1. 參數讀取（Body > Env）
         * =============================== */
        const birthDate = req.body.birthDate || process.env.BIRTH_DATE;

        const birthTimeIndex = req.body.birthTimeIndex !== undefined ? parseInt(req.body.birthTimeIndex, 10) : parseInt(process.env.BIRTH_TIME_INDEX || '11', 10);

        const gender = req.body.gender || process.env.GENDER || 'male';

        /* ===============================
         * 2. 參數驗證
         * =============================== */
        if (!birthDate) {
            return res.status(400).json({ error: 'Missing birthDate' });
        }

        if (Number.isNaN(birthTimeIndex) || birthTimeIndex < 0 || birthTimeIndex > 11) {
            return res.status(400).json({ error: 'Invalid birthTimeIndex (0–11)' });
        }

        /* ===============================
         * 3. 流日處理（關鍵修正）
         * - 未指定日期 → 本地今天 00:00
         * - 避免 UTC / ISO 漂移
         * =============================== */
        let targetDate;
        let targetDateStr;

        if (req.body.targetDate) {
            targetDate = new Date(req.body.targetDate);
            targetDateStr = req.body.targetDate;
        } else {
            const now = new Date();
            targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            targetDateStr = targetDate.toISOString();
        }

        console.log(`[Ziwei] birthDate=${birthDate}, timeIndex=${birthTimeIndex}, gender=${gender}, targetDate=${targetDateStr}`);

        /* ===============================
         * 4. 排盤
         * =============================== */
        const astrolabe = astro.bySolar(birthDate, birthTimeIndex, gender, true, 'zh-TW');

        const horoscope = astrolabe.horoscope(targetDate);
        const dailyPalace = horoscope?.daily;

        if (!dailyPalace) {
            throw new Error('Daily palace calculation failed');
        }

        /* ===============================
         * 5. iztro 結構防呆
         * =============================== */
        const majorStars = dailyPalace.majorStars || [];
        const minorStars = dailyPalace.minorStars || [];
        const allStars = dailyPalace.stars || [];

        /* ===============================
         * 6. AI / n8n 友善輸出
         * =============================== */
        const responseData = {
            targetDate: targetDateStr.split('T')[0],

            user: {
                birthDate,
                gender,
                birthTimeIndex,
            },

            lunarDate: astrolabe.lunarDate?.toString() || '',

            palace: {
                name: dailyPalace.name || '未知宮位',
                earthly_branch: dailyPalace.earthlyBranch || '',
            },

            stars: {
                major: majorStars.map((s) => `${s.name}(${s.brightness})`).join(', ') || '無主星（借對宮）',

                minor: minorStars.map((s) => s.name).join(', ') || '',
            },

            mutations:
                allStars
                    .filter((s) => s.mutagen)
                    .map((s) => `${s.name}化${s.mutagen}`)
                    .join(', ') || '無四化',

            has_risk: allStars.some((s) => ['擎羊', '陀羅', '火星', '鈴星'].includes(s.name) || s.mutagen === '忌'),
        };

        return res.json(responseData);
    } catch (error) {
        console.error('[Ziwei API Error]', error);

        // 生產環境可關閉 stack
        return res.status(500).json({
            error: error.message,
            stack: process.env.NODE_ENV === 'production' ? undefined : error.stack,
        });
    }
});

app.listen(port, () => {
    console.log(`Ziwei API running on port ${port}`);
});

export default function createPatchView(patchConnection) {
    const root = document.createElement("div");
    root.style.cssText = `
        width: 760px;
        height: 440px;
        box-sizing: border-box;
        background: #0b0b0c;
        color: #f2f2f4;
        font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 18px 22px 18px 22px;
        user-select: none;
        -webkit-user-select: none;
        overflow: hidden;
    `;

    // State model synchronized with Cmajor endpoints
    const state = {
        mode: 0,
        cutoff: 90.0,
        amount: 0.6,
        spread: 0.25,
        stereoOffset: 0.0,
        symmetry: -1.0,
        mix: 1.0
    };

    const defaults = {
        mode: 0,
        cutoff: 90.0,
        amount: 0.6,
        spread: 0.25,
        stereoOffset: 0.0,
        symmetry: -1.0,
        mix: 1.0
    };

    let bypassed = false;
    let savedMixBeforeBypass = 1.0;

    // =========================================================================
    // Header: Chromatic "PRISMARING" Wordmark & Flat Mode Switcher
    // =========================================================================
    const header = document.createElement("div");
    header.style.cssText = `
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: 28px;
        margin-bottom: 12px;
    `;

    // PRISMARING Chromatic Aberration Logo
    const logoContainer = document.createElement("div");
    logoContainer.style.cssText = `
        display: inline-flex;
        align-items: center;
        font-size: 18px;
        line-height: 1;
        letter-spacing: 0.5px;
    `;

    const prismaStack = document.createElement("span");
    prismaStack.style.cssText = `
        position: relative;
        display: inline-block;
        font-weight: 800;
    `;

    const prismaPink = document.createElement("span");
    prismaPink.textContent = "PRISMA";
    prismaPink.style.cssText = `
        position: absolute;
        left: -1.6px;
        top: 0;
        color: #ff1e7a;
        mix-blend-mode: screen;
        pointer-events: none;
    `;

    const prismaCyan = document.createElement("span");
    prismaCyan.textContent = "PRISMA";
    prismaCyan.style.cssText = `
        position: absolute;
        left: 1.6px;
        top: 0;
        color: #00f0ff;
        mix-blend-mode: screen;
        pointer-events: none;
    `;

    const prismaWhite = document.createElement("span");
    prismaWhite.textContent = "PRISMA";
    prismaWhite.style.cssText = `
        position: relative;
        color: #ffffff;
        mix-blend-mode: screen;
    `;

    prismaStack.appendChild(prismaPink);
    prismaStack.appendChild(prismaCyan);
    prismaStack.appendChild(prismaWhite);

    const ringText = document.createElement("span");
    ringText.textContent = "RING";
    ringText.style.cssText = `
        font-weight: 600;
        color: #f4f4f6;
        margin-left: 1px;
    `;

    logoContainer.appendChild(prismaStack);
    logoContainer.appendChild(ringText);

    // Flat Minimal Mode Toggle
    const modeContainer = document.createElement("div");
    modeContainer.style.cssText = `
        display: flex;
        background: #0b0b0c;
        border: 1px solid #3a3a40;
        border-radius: 999px;
        padding: 2px;
        gap: 2px;
    `;

    const btnAllPass = document.createElement("button");
    const btnSpectral = document.createElement("button");

    const modeBtnBaseStyle = `
        border: none;
        border-radius: 999px;
        padding: 4px 12px;
        font-size: 9.5px;
        font-weight: 700;
        letter-spacing: 1px;
        cursor: pointer;
        transition: background 0.12s ease, color 0.12s ease;
        outline: none;
    `;

    btnAllPass.textContent = "ANTI-APF";
    btnSpectral.textContent = "SPECTRAL";

    function updateModeButtons() {
        if (state.mode === 0) {
            btnAllPass.style.cssText = modeBtnBaseStyle + `
                background: #00f0ff;
                color: #0b0b0c;
            `;
            btnSpectral.style.cssText = modeBtnBaseStyle + `
                background: transparent;
                color: #7c7c85;
            `;
        } else {
            btnAllPass.style.cssText = modeBtnBaseStyle + `
                background: transparent;
                color: #7c7c85;
            `;
            btnSpectral.style.cssText = modeBtnBaseStyle + `
                background: #ff1e7a;
                color: #ffffff;
            `;
        }
    }

    btnAllPass.addEventListener("click", () => setParameter("mode", 0, true));
    btnSpectral.addEventListener("click", () => setParameter("mode", 1, true));

    modeContainer.appendChild(btnAllPass);
    modeContainer.appendChild(btnSpectral);

    header.appendChild(logoContainer);
    header.appendChild(modeContainer);
    root.appendChild(header);

    // =========================================================================
    // Center Rounded Visualizer Container (Matching Sketch Frame)
    // =========================================================================
    const vizWrapper = document.createElement("div");
    vizWrapper.style.cssText = `
        position: relative;
        width: 100%;
        height: 244px;
        background: #0b0b0c;
        border: 1px solid #525259;
        border-radius: 16px;
        overflow: hidden;
        box-sizing: border-box;
    `;

    const canvas = document.createElement("canvas");
    const dpr = window.devicePixelRatio || 1;
    const canvasWidth = 716;
    const canvasHeight = 244;
    canvas.width = canvasWidth * dpr;
    canvas.height = canvasHeight * dpr;
    canvas.style.cssText = `
        width: 100%;
        height: 100%;
        display: block;
        cursor: crosshair;
    `;
    vizWrapper.appendChild(canvas);
    root.appendChild(vizWrapper);

    const ctx = canvas.getContext("2d");

    // Logarithmic frequency <-> X coordinate helpers
    const MIN_FREQ = 20.0;
    const MAX_FREQ = 20000.0;
    const LOG_MIN = Math.log10(MIN_FREQ);
    const LOG_MAX = Math.log10(MAX_FREQ);
    const PAD_L = 44;
    const PAD_R = 40;
    const PAD_T = 26;
    const PAD_B = 22;

    function freqToX(freq) {
        const plotW = canvasWidth - PAD_L - PAD_R;
        const norm = (Math.log10(Math.max(MIN_FREQ, Math.min(MAX_FREQ, freq))) - LOG_MIN) / (LOG_MAX - LOG_MIN);
        return PAD_L + norm * plotW;
    }

    function xToFreq(x) {
        const plotW = canvasWidth - PAD_L - PAD_R;
        const norm = Math.max(0, Math.min(1, (x - PAD_L) / plotW));
        return Math.pow(10, LOG_MIN + norm * (LOG_MAX - LOG_MIN));
    }

    function yToAmount(y) {
        const plotH = canvasHeight - PAD_T - PAD_B;
        return 1.0 - Math.max(0, Math.min(1, (y - PAD_T) / plotH));
    }

    let isCanvasDragging = false;
    let hoverPos = null;

    function updateFromPointer(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvasWidth / rect.width;
        const scaleY = canvasHeight / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        setParameter("cutoff", xToFreq(x), true);
        setParameter("amount", yToAmount(y), true);
    }

    canvas.addEventListener("pointerdown", (e) => {
        isCanvasDragging = true;
        canvas.setPointerCapture(e.pointerId);
        updateFromPointer(e);
    });

    canvas.addEventListener("pointermove", (e) => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvasWidth / rect.width;
        const scaleY = canvasHeight / rect.height;
        hoverPos = {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
        if (isCanvasDragging) {
            updateFromPointer(e);
        } else {
            drawVisualizer();
        }
    });

    canvas.addEventListener("pointerup", (e) => {
        if (isCanvasDragging) {
            isCanvasDragging = false;
            canvas.releasePointerCapture(e.pointerId);
            drawVisualizer();
        }
    });

    canvas.addEventListener("pointerleave", () => {
        hoverPos = null;
        if (!isCanvasDragging) drawVisualizer();
    });

    // =========================================================================
    // Real-Time Analytical Phase & Bipolar Group Delay Curve Computation
    // =========================================================================
    function computeChannelCurves(fcChannel, sampleRate, freqs) {
        const numPts = freqs.length;
        const wrappedPhase = new Float32Array(numPts);
        const preDelayMs = new Float32Array(numPts);
        const postDelayMs = new Float32Array(numPts);

        const wPre = 0.5 * (1.0 - state.symmetry);
        const wPost = 0.5 * (1.0 + state.symmetry);
        const fftSize = 8192;
        const halfFft = 4096;
        const maxWindowMs = (0.45 * fftSize / sampleRate) * 1000.0;

        if (state.mode === 0) {
            const exactStages = state.amount * 127.0 + 1.0;
            const nActive = Math.max(1, Math.min(128, Math.floor(exactStages)));
            const frac = exactStages - nActive;
            const nCompute = (frac > 0.0001 && nActive < 128) ? (nActive + 1) : nActive;

            const q = 0.707 + state.spread * 2.5;
            const invTwoQ = 0.5 / q;
            const maxFreq = 0.48 * sampleRate;
            const denom = nCompute > 1 ? (nCompute - 1) : 1.0;

            const b0Arr = new Float64Array(nCompute);
            const b1Arr = new Float64Array(nCompute);

            for (let i = 0; i < nCompute; i++) {
                const ui = nCompute > 1 ? (i / denom - 0.5) : 0.0;
                const fi = Math.max(20.0, Math.min(maxFreq, fcChannel * Math.pow(2.0, ui * state.spread * 2.0)));
                const w0 = (2.0 * Math.PI * fi) / sampleRate;
                const alpha = Math.sin(w0) * invTwoQ;
                const invA0 = 1.0 / (1.0 + alpha);
                b0Arr[i] = (1.0 - alpha) * invA0;
                b1Arr[i] = (-2.0 * Math.cos(w0)) * invA0;
            }

            function evalUnwrappedPhase(freq) {
                const w = (2.0 * Math.PI * freq) / sampleRate;
                const cw = Math.cos(w);
                const sw = Math.sin(w);
                const c2w = Math.cos(2.0 * w);
                const s2w = Math.sin(2.0 * w);

                let totalPhi = 0.0;
                for (let i = 0; i < nActive; i++) {
                    const b0 = b0Arr[i];
                    const b1 = b1Arr[i];
                    const reD = 1.0 + b1 * cw + b0 * c2w;
                    const imD = -(b1 * sw + b0 * s2w);
                    totalPhi += -2.0 * w - 2.0 * Math.atan2(imD, reD);
                }

                if (nCompute > nActive) {
                    const i = nActive;
                    const b0 = b0Arr[i];
                    const b1 = b1Arr[i];
                    const reD = 1.0 + b1 * cw + b0 * c2w;
                    const imD = -(b1 * sw + b0 * s2w);
                    totalPhi += frac * (-2.0 * w - 2.0 * Math.atan2(imD, reD));
                }

                return totalPhi;
            }

            for (let m = 0; m < numPts; m++) {
                const f = freqs[m];
                const rawPhi = evalUnwrappedPhase(f);
                const effectivePhi = (wPost - wPre) * rawPhi;
                let wPhi = ((effectivePhi + Math.PI) % (2.0 * Math.PI));
                if (wPhi < 0) wPhi += 2.0 * Math.PI;
                wrappedPhase[m] = wPhi - Math.PI;

                const df = Math.max(0.25, f * 0.002);
                const fLo = Math.max(1.0, f - df);
                const fHi = Math.min(0.49 * sampleRate, f + df);
                const dPhi = evalUnwrappedPhase(fHi) - evalUnwrappedPhase(fLo);
                const dOmega = 2.0 * Math.PI * (fHi - fLo);
                const envMs = Math.min(maxWindowMs, Math.max(0.0, -dPhi / dOmega) * 1000.0);

                preDelayMs[m] = -wPre * envMs;
                postDelayMs[m] = wPost * envMs;
            }
        } else {
            const width = 0.08 + state.spread * 1.92;
            const halfPhiMax = 0.5 * state.amount * 16.0 * Math.PI;
            const binFreqStep = sampleRate / fftSize;
            const ln2 = Math.LN2;

            let unitMaxStep = 0.0;
            let prevTh = Math.tanh(Math.log2(binFreqStep / fcChannel) / width);
            for (let k = 1; k < halfFft - 1; k++) {
                const fkNext = (k + 1) * binFreqStep;
                const curTh = Math.tanh(Math.log2(fkNext / fcChannel) / width);
                const step = Math.abs(curTh - prevTh);
                if (step > unitMaxStep) unitMaxStep = step;
                prevTh = curTh;
            }

            let clampedHalfPhiMax = halfPhiMax;
            if (unitMaxStep > 1e-7) {
                const maxAllowedHalfPhi = (0.45 * 2.0 * Math.PI) / unitMaxStep;
                if (clampedHalfPhiMax > maxAllowedHalfPhi) {
                    clampedHalfPhiMax = maxAllowedHalfPhi;
                }
            }

            for (let m = 0; m < numPts; m++) {
                const f = freqs[m];
                const dk = Math.log2(f / fcChannel);
                const u = dk / width;
                const th = Math.tanh(u);
                const dPhiPre = -clampedHalfPhiMax * th;
                const effectivePhi = (wPost - wPre) * dPhiPre;

                let wPhi = ((effectivePhi + Math.PI) % (2.0 * Math.PI));
                if (wPhi < 0) wPhi += 2.0 * Math.PI;
                wrappedPhase[m] = wPhi - Math.PI;

                const sech = 1.0 / Math.cosh(Math.max(-20.0, Math.min(20.0, u)));
                const sech2 = sech * sech;
                const dPhiDomega = (clampedHalfPhiMax * sech2) / (width * ln2 * 2.0 * Math.PI * f);
                const envMs = Math.min(maxWindowMs, Math.abs(dPhiDomega) * 1000.0);

                preDelayMs[m] = -wPre * envMs;
                postDelayMs[m] = wPost * envMs;
            }
        }

        return { wrappedPhase, preDelayMs, postDelayMs };
    }

    function drawVisualizer() {
        ctx.save();
        ctx.scale(dpr, dpr);

        const plotW = canvasWidth - PAD_L - PAD_R;
        const plotH = canvasHeight - PAD_T - PAD_B;
        const zeroY = Math.round(PAD_T + plotH * 0.5) + 0.5;
        const halfPlotH = plotH * 0.5;

        // Flat pure black background
        ctx.fillStyle = "#0b0b0c";
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);

        const alphaScale = bypassed ? 0.3 : 1.0;
        ctx.globalAlpha = alphaScale;

        // Minimalist vertical frequency grid
        const gridFreqs = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
        ctx.font = '500 9px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
        ctx.textAlign = "center";

        for (const f of gridFreqs) {
            const x = Math.round(freqToX(f)) + 0.5;
            ctx.beginPath();
            ctx.moveTo(x, PAD_T);
            ctx.lineTo(x, PAD_T + plotH);
            ctx.strokeStyle = "#1a1a1e";
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.fillStyle = "#5c5c66";
            const label = f >= 1000 ? `${f / 1000}k` : `${f}`;
            ctx.fillText(label, x, PAD_T + plotH + 14);
        }

        // Minimalist horizontal axis lines (0 ms center line + bounds)
        for (let i = 0; i <= 4; i++) {
            const y = Math.round(PAD_T + (plotH * i) / 4) + 0.5;
            ctx.beginPath();
            ctx.moveTo(PAD_L, y);
            ctx.lineTo(PAD_L + plotW, y);
            ctx.strokeStyle = i === 2 ? "#2d2d34" : "#16161a";
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        const numPts = 360;
        const freqs = new Float64Array(numPts);
        for (let m = 0; m < numPts; m++) {
            const norm = m / (numPts - 1);
            freqs[m] = Math.pow(10, LOG_MIN + norm * (LOG_MAX - LOG_MIN));
        }

        const sampleRate = 48000.0;
        const fcL = state.cutoff * Math.pow(2.0, -0.5 * state.stereoOffset);
        const fcR = state.cutoff * Math.pow(2.0,  0.5 * state.stereoOffset);
        const hasStereoSplit = Math.abs(state.stereoOffset) >= 0.005;

        const leftData = computeChannelCurves(fcL, sampleRate, freqs);
        const rightData = hasStereoSplit ? computeChannelCurves(fcR, sampleRate, freqs) : leftData;

        let peakAbsGD = 10.0;
        let maxPreSuctionMs = 0.0;
        for (let m = 0; m < numPts; m++) {
            const absPreL = Math.abs(leftData.preDelayMs[m]);
            const absPostL = Math.abs(leftData.postDelayMs[m]);
            const absPreR = Math.abs(rightData.preDelayMs[m]);
            const absPostR = Math.abs(rightData.postDelayMs[m]);

            peakAbsGD = Math.max(peakAbsGD, absPreL, absPostL, absPreR, absPostR);
            maxPreSuctionMs = Math.max(maxPreSuctionMs, absPreL, absPreR);
        }
        const gdScaleMax = Math.ceil(peakAbsGD * 1.15);

        // Left Y-Axis labels
        ctx.textAlign = "right";
        ctx.fillStyle = "#5c5c66";
        ctx.fillText(`+${gdScaleMax}ms`, PAD_L - 6, PAD_T + 6);
        ctx.fillStyle = "#a2a2ad";
        ctx.fillText(`0 ms`, PAD_L - 6, zeroY + 3);
        ctx.fillStyle = "#5c5c66";
        ctx.fillText(`-${gdScaleMax}ms`, PAD_L - 6, PAD_T + plotH);

        // Right Y-Axis labels
        ctx.textAlign = "left";
        ctx.fillText(`+π`, PAD_L + plotW + 6, PAD_T + 6);
        ctx.fillText(`0`, PAD_L + plotW + 6, zeroY + 3);
        ctx.fillText(`-π`, PAD_L + plotW + 6, PAD_T + plotH);

        function drawPhaseCurve(phaseArr, strokeColor, lineWidth) {
            ctx.beginPath();
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = lineWidth;
            let started = false;
            for (let m = 0; m < numPts; m++) {
                const x = PAD_L + (m / (numPts - 1)) * plotW;
                const normY = 0.5 - (phaseArr[m] / (2.0 * Math.PI));
                const y = PAD_T + normY * plotH;

                if (!started) {
                    ctx.moveTo(x, y);
                    started = true;
                } else if (Math.abs(phaseArr[m] - phaseArr[m - 1]) > Math.PI) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
            }
            ctx.stroke();
        }

        function drawFlatGroupDelayCurve(gdArr, strokeColor, fillColor, lineWidth) {
            ctx.beginPath();
            for (let m = 0; m < numPts; m++) {
                const x = PAD_L + (m / (numPts - 1)) * plotW;
                const normSigned = Math.max(-1.0, Math.min(1.0, gdArr[m] / gdScaleMax));
                const y = zeroY - normSigned * halfPlotH;
                if (m === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = lineWidth;
            ctx.stroke();

            if (fillColor) {
                ctx.lineTo(PAD_L + plotW, zeroY);
                ctx.lineTo(PAD_L, zeroY);
                ctx.closePath();
                ctx.fillStyle = fillColor;
                ctx.fill();
            }
        }

        const showPre = state.symmetry < 0.999;
        const showPost = state.symmetry > -0.999;

        if (!hasStereoSplit) {
            drawPhaseCurve(leftData.wrappedPhase, "#2c2c34", 1.0);
            const mainColor = state.mode === 0 ? "#00f0ff" : "#ff1e7a";
            const preFill = state.mode === 0 ? "rgba(0, 240, 255, 0.10)" : "rgba(255, 30, 122, 0.10)";
            const postFill = "rgba(255, 255, 255, 0.05)";

            if (showPre) {
                drawFlatGroupDelayCurve(leftData.preDelayMs, mainColor, preFill, 1.8);
            }
            if (showPost) {
                drawFlatGroupDelayCurve(leftData.postDelayMs, showPre ? "#d8d8df" : mainColor, postFill, showPre ? 1.4 : 1.8);
            }
        } else {
            drawPhaseCurve(leftData.wrappedPhase, "rgba(0, 240, 255, 0.22)", 1.0);
            drawPhaseCurve(rightData.wrappedPhase, "rgba(255, 30, 122, 0.22)", 1.0);
            if (showPre) {
                drawFlatGroupDelayCurve(leftData.preDelayMs, "#00f0ff", "rgba(0, 240, 255, 0.08)", 1.7);
                drawFlatGroupDelayCurve(rightData.preDelayMs, "#ff1e7a", "rgba(255, 30, 122, 0.08)", 1.7);
            }
            if (showPost) {
                drawFlatGroupDelayCurve(leftData.postDelayMs, "rgba(0, 240, 255, 0.5)", null, 1.2);
                drawFlatGroupDelayCurve(rightData.postDelayMs, "rgba(255, 30, 122, 0.5)", null, 1.2);
            }
        }

        function drawCutoffMarker(freq, color, label) {
            const cx = freqToX(freq);

            ctx.beginPath();
            ctx.moveTo(cx, PAD_T);
            ctx.lineTo(cx, PAD_T + plotH);
            ctx.strokeStyle = color;
            ctx.setLineDash([2, 3]);
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.setLineDash([]);

            const cy = PAD_T + (1.0 - state.amount) * plotH;
            ctx.beginPath();
            ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
            ctx.fillStyle = "#0b0b0c";
            ctx.fill();
            ctx.lineWidth = 1.8;
            ctx.strokeStyle = color;
            ctx.stroke();

            if (label) {
                ctx.font = '700 9px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
                ctx.fillStyle = color;
                ctx.textAlign = "center";
                ctx.fillText(label, cx, PAD_T - 6);
            }
        }

        if (!hasStereoSplit) {
            const accent = state.mode === 0 ? "#00f0ff" : "#ff1e7a";
            drawCutoffMarker(state.cutoff, accent, "");
        } else {
            drawCutoffMarker(fcL, "#00f0ff", "L");
            drawCutoffMarker(fcR, "#ff1e7a", "R");
        }

        // Minimal top telemetry text
        ctx.textAlign = "left";
        ctx.font = '600 9px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
        if (!hasStereoSplit) {
            const accent = state.mode === 0 ? "#00f0ff" : "#ff1e7a";
            ctx.fillStyle = accent;
            ctx.fillText(`PRE -${maxPreSuctionMs.toFixed(1)} ms`, PAD_L + 4, 15);
            ctx.fillStyle = "#6e6e78";
            ctx.fillText(`•  ${formatFreq(state.cutoff)}`, PAD_L + 78, 15);
        } else {
            ctx.fillStyle = "#00f0ff";
            ctx.fillText(`L ${formatFreq(fcL)}`, PAD_L + 4, 15);
            ctx.fillStyle = "#ff1e7a";
            ctx.fillText(`R ${formatFreq(fcR)}`, PAD_L + 78, 15);
        }

        ctx.textAlign = "right";
        ctx.fillStyle = "#6e6e78";
        if (state.mode === 0) {
            const stages = Math.round(state.amount * 127 + 1);
            ctx.fillText(`${stages} STAGES`, PAD_L + plotW - 4, 15);
        } else {
            const peakPi = (state.amount * 16.0).toFixed(1);
            ctx.fillText(`${peakPi}π RAD`, PAD_L + plotW - 4, 15);
        }

        if (hoverPos || isCanvasDragging) {
            const pos = hoverPos || { x: freqToX(state.cutoff), y: PAD_T + (1.0 - state.amount) * plotH };
            const clampedX = Math.max(PAD_L, Math.min(PAD_L + plotW, pos.x));
            const clampedY = Math.max(PAD_T, Math.min(PAD_T + plotH, pos.y));
            const hFreq = isCanvasDragging ? state.cutoff : xToFreq(clampedX);
            const hAmt = isCanvasDragging ? state.amount : yToAmount(clampedY);

            ctx.beginPath();
            ctx.moveTo(clampedX, PAD_T);
            ctx.lineTo(clampedX, PAD_T + plotH);
            ctx.moveTo(PAD_L, clampedY);
            ctx.lineTo(PAD_L + plotW, clampedY);
            ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
            ctx.lineWidth = 1;
            ctx.stroke();

            const badgeText = `${formatFreq(hFreq)} · ${Math.round(hAmt * 100)}%`;
            ctx.font = '600 9px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
            const textW = ctx.measureText(badgeText).width + 10;
            const bx = Math.min(PAD_L + plotW - textW - 4, Math.max(PAD_L + 4, clampedX + 8));
            const by = Math.max(PAD_T + 4, clampedY - 20);

            ctx.fillStyle = "#0b0b0c";
            ctx.strokeStyle = "#3e3e46";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(bx, by, textW, 16, 4);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#f2f2f4";
            ctx.textAlign = "left";
            ctx.fillText(badgeText, bx + 5, by + 11);
        }

        ctx.restore();
    }

    // =========================================================================
    // Bottom Controls Bar: Power/Bypass Button (Left) + 6 Flat Minimal Knobs
    // =========================================================================
    const bottomRow = document.createElement("div");
    bottomRow.style.cssText = `
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 14px;
        height: 112px;
        gap: 16px;
    `;

    // Bottom-Left Power / Bypass Button (Exact Sketch Icon)
    const powerBtn = document.createElement("button");
    powerBtn.title = "Bypass";
    powerBtn.style.cssText = `
        width: 58px;
        height: 58px;
        flex-shrink: 0;
        background: transparent;
        border: none;
        padding: 0;
        margin-left: 6px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        outline: none;
    `;

    const powerSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    powerSvg.setAttribute("viewBox", "0 0 48 48");
    powerSvg.setAttribute("width", "44");
    powerSvg.setAttribute("height", "44");

    const powerArc = document.createElementNS("http://www.w3.org/2000/svg", "path");
    powerArc.setAttribute("d", "M 15.5 11.5 A 16 16 0 1 0 32.5 11.5");
    powerArc.setAttribute("fill", "none");
    powerArc.setAttribute("stroke-width", "2.6");
    powerArc.setAttribute("stroke-linecap", "round");

    const powerStem = document.createElementNS("http://www.w3.org/2000/svg", "line");
    powerStem.setAttribute("x1", "24");
    powerStem.setAttribute("y1", "6");
    powerStem.setAttribute("x2", "24");
    powerStem.setAttribute("y2", "21");
    powerStem.setAttribute("stroke-width", "2.6");
    powerStem.setAttribute("stroke-linecap", "round");

    powerSvg.appendChild(powerArc);
    powerSvg.appendChild(powerStem);
    powerBtn.appendChild(powerSvg);

    function updatePowerButton() {
        const strokeColor = bypassed ? "#46464f" : "#b8b8c2";
        powerArc.setAttribute("stroke", strokeColor);
        powerStem.setAttribute("stroke", strokeColor);
    }

    powerBtn.addEventListener("click", () => {
        if (!bypassed) {
            savedMixBeforeBypass = state.mix > 0.001 ? state.mix : 1.0;
            bypassed = true;
            setParameter("mix", 0.0, true);
        } else {
            bypassed = false;
            setParameter("mix", savedMixBeforeBypass, true);
        }
    });

    bottomRow.appendChild(powerBtn);

    // 6-Knob Flat Rotary Deck
    const knobsGrid = document.createElement("div");
    knobsGrid.style.cssText = `
        flex: 1;
        display: grid;
        grid-template-columns: repeat(6, 1fr);
        gap: 6px;
        height: 100%;
        align-items: center;
    `;

    function formatFreq(hz) {
        if (hz >= 10000) return `${(hz / 1000).toFixed(1)} kHz`;
        if (hz >= 1000) return `${(hz / 1000).toFixed(2)} kHz`;
        if (hz >= 100) return `${Math.round(hz)} Hz`;
        return `${hz.toFixed(1)} Hz`;
    }

    const knobConfigs = [
        {
            id: "cutoff",
            label: "CUTOFF",
            min: 20.0,
            max: 20000.0,
            isLog: true,
            bipolar: false,
            detented: false,
            format: (v) => formatFreq(v)
        },
        {
            id: "amount",
            label: "AMOUNT",
            min: 0.0,
            max: 1.0,
            isLog: false,
            bipolar: false,
            detented: false,
            format: (v) => `${Math.round(v * 100)}%`
        },
        {
            id: "spread",
            label: "SPREAD",
            min: 0.0,
            max: 1.0,
            isLog: false,
            bipolar: false,
            detented: false,
            format: (v) => `${Math.round(v * 100)}%`
        },
        {
            id: "stereoOffset",
            label: "STEREO",
            min: -1.0,
            max: 1.0,
            isLog: false,
            bipolar: true,
            detented: true,
            format: (v) => {
                const pct = Math.round(v * 100);
                if (pct === 0) return "0%";
                return pct > 0 ? `+${pct}%` : `${pct}%`;
            }
        },
        {
            id: "symmetry",
            label: "SYMMETRY",
            min: -1.0,
            max: 1.0,
            isLog: false,
            bipolar: true,
            detented: true,
            format: (v) => {
                if (v <= -0.99) return "100% PRE";
                if (v >= 0.99) return "100% POST";
                if (Math.abs(v) < 0.02) return "50 / 50";
                const prePct = Math.round(0.5 * (1.0 - v) * 100);
                return `${prePct} / ${100 - prePct}`;
            }
        },
        {
            id: "mix",
            label: "MIX",
            min: 0.0,
            max: 1.0,
            isLog: false,
            bipolar: false,
            detented: false,
            format: (v) => `${Math.round(v * 100)}%`
        }
    ];

    const knobUpdaters = {};

    function valToNorm(cfg, val) {
        if (cfg.isLog) {
            return (Math.log10(val) - Math.log10(cfg.min)) / (Math.log10(cfg.max) - Math.log10(cfg.min));
        }
        return (val - cfg.min) / (cfg.max - cfg.min);
    }

    function normToVal(cfg, norm) {
        const clamped = Math.max(0, Math.min(1, norm));
        if (cfg.isLog) {
            return Math.pow(10, Math.log10(cfg.min) + clamped * (Math.log10(cfg.max) - Math.log10(cfg.min)));
        }
        return cfg.min + clamped * (cfg.max - cfg.min);
    }

    for (const cfg of knobConfigs) {
        const cell = document.createElement("div");
        cell.style.cssText = `
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            height: 98px;
        `;

        const labelEl = document.createElement("div");
        labelEl.textContent = cfg.label;
        labelEl.style.cssText = `
            font-size: 9.5px;
            font-weight: 600;
            letter-spacing: 1.1px;
            color: #7c7c85;
        `;

        const knobCanvas = document.createElement("canvas");
        const kSize = 54;
        knobCanvas.width = kSize * dpr;
        knobCanvas.height = kSize * dpr;
        knobCanvas.style.cssText = `
            width: ${kSize}px;
            height: ${kSize}px;
            cursor: ns-resize;
        `;
        const kCtx = knobCanvas.getContext("2d");

        const readoutEl = document.createElement("div");
        readoutEl.style.cssText = `
            font-size: 10px;
            font-weight: 500;
            font-variant-numeric: tabular-nums;
            color: #d4d4dc;
            text-align: center;
        `;

        function drawKnob() {
            kCtx.save();
            kCtx.scale(dpr, dpr);
            kCtx.clearRect(0, 0, kSize, kSize);

            const cx = kSize / 2;
            const cy = kSize / 2;
            const radius = 21;
            const startAngle = 0.75 * Math.PI;
            const endAngle = 2.25 * Math.PI;
            const norm = valToNorm(cfg, state[cfg.id]);
            const valAngle = startAngle + norm * (endAngle - startAngle);

            const accentColor = bypassed
                ? "#4a4a52"
                : (state.mode === 0 ? "#00f0ff" : "#ff1e7a");

            // Flat outer track arc
            kCtx.beginPath();
            kCtx.arc(cx, cy, radius, startAngle, endAngle);
            kCtx.strokeStyle = "#26262c";
            kCtx.lineWidth = 2.2;
            kCtx.lineCap = "round";
            kCtx.stroke();

            // Active value arc
            kCtx.beginPath();
            if (cfg.bipolar) {
                const centerAngle = 1.5 * Math.PI;
                kCtx.arc(cx, cy, radius, Math.min(centerAngle, valAngle), Math.max(centerAngle, valAngle));
            } else {
                kCtx.arc(cx, cy, radius, startAngle, valAngle);
            }
            kCtx.strokeStyle = accentColor;
            kCtx.lineWidth = 2.2;
            kCtx.lineCap = "round";
            kCtx.stroke();

            // Flat minimal inner circle
            kCtx.beginPath();
            kCtx.arc(cx, cy, 15.5, 0, Math.PI * 2);
            kCtx.fillStyle = "#0b0b0c";
            kCtx.fill();
            kCtx.lineWidth = 1.2;
            kCtx.strokeStyle = "#3e3e46";
            kCtx.stroke();

            // Crisp flat pointer line
            const px1 = cx + Math.cos(valAngle) * 5;
            const py1 = cy + Math.sin(valAngle) * 5;
            const px2 = cx + Math.cos(valAngle) * 14;
            const py2 = cy + Math.sin(valAngle) * 14;

            kCtx.beginPath();
            kCtx.moveTo(px1, py1);
            kCtx.lineTo(px2, py2);
            kCtx.strokeStyle = bypassed ? "#666670" : "#f4f4f6";
            kCtx.lineWidth = 2;
            kCtx.lineCap = "round";
            kCtx.stroke();

            kCtx.restore();
            readoutEl.style.color = bypassed ? "#5c5c66" : "#d4d4dc";
            readoutEl.textContent = cfg.format(state[cfg.id]);
        }

        knobUpdaters[cfg.id] = drawKnob;

        let dragging = false;
        let startY = 0;
        let startNorm = 0;

        knobCanvas.addEventListener("pointerdown", (e) => {
            dragging = true;
            startY = e.clientY;
            startNorm = valToNorm(cfg, state[cfg.id]);
            knobCanvas.setPointerCapture(e.pointerId);
        });

        knobCanvas.addEventListener("pointermove", (e) => {
            if (!dragging) return;
            const sensitivity = e.shiftKey ? 0.0012 : 0.0055;
            const deltaNorm = (startY - e.clientY) * sensitivity;
            let newVal = normToVal(cfg, startNorm + deltaNorm);
            if (cfg.detented && !e.shiftKey && Math.abs(newVal) < 0.025) {
                newVal = 0.0;
            }
            if (cfg.id === "mix" && newVal > 0.001) {
                bypassed = false;
            }
            setParameter(cfg.id, newVal, true);
        });

        knobCanvas.addEventListener("pointerup", (e) => {
            if (dragging) {
                dragging = false;
                knobCanvas.releasePointerCapture(e.pointerId);
            }
        });

        knobCanvas.addEventListener("dblclick", () => {
            if (cfg.id === "mix") bypassed = false;
            setParameter(cfg.id, defaults[cfg.id], true);
        });

        knobCanvas.addEventListener("wheel", (e) => {
            e.preventDefault();
            const step = e.shiftKey ? 0.005 : 0.025;
            const dir = e.deltaY < 0 ? 1 : -1;
            const newNorm = valToNorm(cfg, state[cfg.id]) + dir * step;
            let newVal = normToVal(cfg, newNorm);
            if (cfg.detented && !e.shiftKey && Math.abs(newVal) < 0.02) {
                newVal = 0.0;
            }
            if (cfg.id === "mix" && newVal > 0.001) {
                bypassed = false;
            }
            setParameter(cfg.id, newVal, true);
        }, { passive: false });

        cell.appendChild(labelEl);
        cell.appendChild(knobCanvas);
        cell.appendChild(readoutEl);
        knobsGrid.appendChild(cell);
    }

    bottomRow.appendChild(knobsGrid);
    root.appendChild(bottomRow);

    // =========================================================================
    // Bidirectional Cmajor Patch Connection & State Sync
    // =========================================================================
    function refreshAllUI() {
        updateModeButtons();
        updatePowerButton();
        for (const id of Object.keys(knobUpdaters)) {
            knobUpdaters[id]();
        }
        drawVisualizer();
    }

    function setParameter(id, value, sendToPatch) {
        if (id === "mode") {
            state.mode = Math.round(value) > 0 ? 1 : 0;
        } else {
            state[id] = value;
        }

        if (sendToPatch && patchConnection) {
            patchConnection.sendEventOrValue(id, state[id]);
        }

        refreshAllUI();
    }

    const paramIds = ["mode", "cutoff", "amount", "spread", "stereoOffset", "symmetry", "mix"];
    const listeners = {};

    if (patchConnection) {
        for (const id of paramIds) {
            const listener = (val) => {
                if (id === "mix" && val > 0.001) bypassed = false;
                setParameter(id, val, false);
            };
            listeners[id] = listener;
            patchConnection.addParameterListener(id, listener);
            patchConnection.requestParameterValue(id);
        }
    }

    refreshAllUI();

    return root;
}
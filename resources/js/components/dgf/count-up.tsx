import { type ReactNode, useEffect, useRef, useState } from 'react';

// French figures: « 1 234 », « 444,7 », « 31,2 » (groups separated by space, nbsp or narrow nbsp).
const NUMBER = /\d{1,3}(?:[\s  ]\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g;

type Part = { text: string } | { value: number; decimals: number; grouped: boolean };

function parse(text: string): Part[] {
    const parts: Part[] = [];
    let last = 0;
    for (const m of text.matchAll(NUMBER)) {
        if (m.index! > last) parts.push({ text: text.slice(last, m.index) });
        const raw = m[0];
        const decimals = raw.includes(',') ? raw.split(',')[1].length : 0;
        parts.push({ value: Number(raw.replace(/[\s  ]/g, '').replace(',', '.')), decimals, grouped: /[\s  ]/.test(raw) || raw.replace(/,.*/, '').length > 4 });
        last = m.index! + raw.length;
    }
    if (last < text.length) parts.push({ text: text.slice(last) });
    return parts;
}

function render(parts: Part[], t: number): string {
    return parts
        .map((p) => ('text' in p ? p.text : new Intl.NumberFormat('fr-FR', { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals, useGrouping: p.grouped }).format(p.value * t)))
        .join('');
}

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Rolls the numbers of a figure up from zero when it scrolls into view, then keeps the exact final text.
 * Non-text children (elements) are rendered as-is. Use `svg` inside an SVG <text>.
 */
export function CountUp({ value, duration = 1100, svg = false }: { value: ReactNode; duration?: number; svg?: boolean }) {
    const text = typeof value === 'number' ? new Intl.NumberFormat('fr-FR').format(value) : typeof value === 'string' ? value : null;
    const [shown, setShown] = useState(() => (text === null || reduced() ? text : render(parse(text), 0)));
    const ref = useRef<HTMLSpanElement & SVGTSpanElement>(null);

    useEffect(() => {
        if (text === null) return;
        const parts = parse(text);
        if (reduced() || !parts.some((p) => 'value' in p) || !ref.current) {
            setShown(text);
            return;
        }
        let frame = 0;
        const run = () => {
            const start = performance.now();
            const step = (now: number) => {
                const k = Math.min((now - start) / duration, 1);
                const eased = 1 - Math.pow(1 - k, 3);
                setShown(k < 1 ? render(parts, eased) : text);
                if (k < 1) frame = requestAnimationFrame(step);
            };
            frame = requestAnimationFrame(step);
        };
        if (!('IntersectionObserver' in window)) {
            run();
            return () => cancelAnimationFrame(frame);
        }
        const io = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting)) {
                    io.disconnect();
                    run();
                }
            },
            { threshold: 0.3 },
        );
        io.observe(ref.current);
        return () => {
            io.disconnect();
            cancelAnimationFrame(frame);
        };
    }, [text, duration]);

    if (text === null) return <>{value}</>;
    // the final text is exposed to assistive tech so screen readers never read intermediate values
    return svg ? (
        <tspan ref={ref}>{shown}</tspan>
    ) : (
        <span ref={ref} className="tabular-nums">
            <span className="sr-only">{text}</span>
            <span aria-hidden>{shown}</span>
        </span>
    );
}

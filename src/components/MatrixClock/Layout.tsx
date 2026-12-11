import type { JSX } from 'react'

export interface ClockPosition {
    part: number;
    x: number;
    y: number;
    ring: number;
    partIndex: number;
    row: number;
    column: number;
    rows: number;
    columns: number;
}

interface Props {
    direction?: 'horizontal' | 'vertical'
    width: number
    height: number
    renderItem: (pos: ClockPosition, diameter: number, key: string, maxRing: number) => JSX.Element
}

const getPos = (direction: 'horizontal' | 'vertical', index: number): { part: number, x: number, y: number } => {
    const rowCount = direction === 'vertical' ? 8 : 16;
    const rowBias = direction === 'vertical' ? 4 : 8;
    const colBias = direction === 'vertical' ? 6 : 3;
    const x = index % rowCount - rowBias >= 0 ? index % rowCount - rowBias + 1 : index % rowCount - rowBias;
    const y = colBias - Math.floor(index / rowCount) <= 0 ? colBias - Math.floor(index / rowCount) - 1 : colBias - Math.floor(index / rowCount);
    const part = direction === 'vertical' ? [2, 4, 1, 3][Number(index % rowCount - rowBias < 0) << 1 | Number(y < 0)] : Math.floor((index % rowCount - rowBias + 8) / 4) + 1;
    return {
        part: part,
        x: x,
        y: y
    }
}

const Layout = (props: Props) => {
    const {direction = 'vertical', width, height, renderItem} = props;
    const columns = direction === 'vertical' ? 8 : 16;
    const rows = 96 / columns;
    const maxRing = Math.floor(Math.hypot((columns - 1) / 2, (rows - 1) / 2));
    const diameter = Math.max(0, Math.floor(Math.min(height / rows, width / columns)));

    const gridStyle = {
        display: 'grid',
        gridTemplateColumns: `repeat(${columns}, ${diameter}px)`,
        gridAutoRows: `${diameter}px`,
        width: columns * diameter,
        height: rows * diameter,
        gap: 0,
    }

    const partIndex = [-1, -1, -1, -1]

    return <div style={gridStyle}>
        {Array.from({length: 96}, (_, index) => {
            const pos = getPos(direction, index)
            // Use actual face centers; the shape coordinates deliberately skip zero.
            const ring = Math.floor(Math.hypot(
                index % columns - (columns - 1) / 2,
                Math.floor(index / columns) - (rows - 1) / 2,
            ));
            partIndex[pos.part - 1] += 1;
            return renderItem({
                ...pos, ring, partIndex: partIndex[pos.part - 1],
                row: Math.floor(index / columns), column: index % columns, rows, columns,
            }, diameter, `${pos.x}${pos.y}${index}`, maxRing)
        })}
    </div>
}

export default Layout

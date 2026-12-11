import type { JSX } from 'react'

interface Props {
    direction?: 'horizontal' | 'vertical'
    width: number
    height: number
    renderItem: (pos: {
        part: number,
        x: number,
        y: number,
        partIndex: number
    }, diameter: number, key: string) => JSX.Element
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
            partIndex[pos.part - 1] += 1;
            return renderItem({...pos, partIndex: partIndex[pos.part - 1]}, diameter, `${pos.x}${pos.y}${index}`)
        })}
    </div>
}

export default Layout

import type { Preview } from '@storybook/react'

const preview: Preview = {
    parameters: {
        backgrounds: {
            options: {
                // 👇 Default options
                dark: { name: 'Dark', value: '#252525' },
                light: { name: 'Light', value: '#f5f5f5' },
            },
            // 👇 Specify which background is shown by default
            initialGlobals: {
                // 👇 Set the initial background color
                backgrounds: { value: 'light' },
            },
        },
    },
}

export default preview;
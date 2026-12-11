import type { Meta, StoryObj } from '@storybook/react';
import MatrixClock from '../../src';

const meta = {
  title: 'MatrixClock',
  component: MatrixClock,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
  render: args => <div style={{
    width: '100%', height: '100dvh', padding: 20, boxSizing: 'border-box',
    background: args.darkMode ? '#252525' : '#fff',
  }}>
    <MatrixClock {...args} />
  </div>,
} satisfies Meta<typeof MatrixClock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Usage: Story = {};
export const Horizontal: Story = { args: { direction: 'horizontal' } };
export const Vertical: Story = { args: { direction: 'vertical' } };
export const DarkMode: Story = { args: { darkMode: true } };

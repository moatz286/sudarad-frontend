import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ShiftCoverage from './ShiftCoverage';
import type { DayCoverage } from '../../api/centerRoom';

const day = (weekday: number, hours: number[]): DayCoverage => ({
  weekday,
  hours,
  uncoveredHours: hours.filter((c) => c === 0).length,
  overlapHours: hours.filter((c) => c > 1).length,
});
const full = (count: number) => new Array(24).fill(count);
const empty = () => new Array(24).fill(0);

describe('ShiftCoverage', () => {
  it('warns about the hours nobody covers on a day that has shifts', () => {
    const hours = [...new Array(8).fill(0), ...new Array(8).fill(1), ...new Array(8).fill(0)];
    render(<ShiftCoverage coverage={[day(0, hours), ...[1, 2, 3, 4, 5, 6].map((d) => day(d, empty()))]} />);

    expect(screen.getByTestId('coverage-gap-0')).toBeInTheDocument();
    expect(screen.queryByTestId('coverage-gap-1')).not.toBeInTheDocument();
  });

  it('flags a day where specialists overlap', () => {
    render(<ShiftCoverage coverage={[day(0, full(2)), ...[1, 2, 3, 4, 5, 6].map((d) => day(d, empty()))]} />);

    expect(screen.getByTestId('coverage-overlap-0')).toBeInTheDocument();
  });

  it('shows no warning for a day covered exactly once', () => {
    render(<ShiftCoverage coverage={[day(0, full(1)), ...[1, 2, 3, 4, 5, 6].map((d) => day(d, empty()))]} />);

    expect(screen.queryByTestId('coverage-gap-0')).not.toBeInTheDocument();
    expect(screen.queryByTestId('coverage-overlap-0')).not.toBeInTheDocument();
  });
});

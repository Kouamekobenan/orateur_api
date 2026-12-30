export interface Clock {
  now(): Date;
}

export const CLOCK_PORT = Symbol('CLOCK_PORT');

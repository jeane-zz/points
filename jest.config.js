/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/miniprogram', '<rootDir>/cloudfunctions/db/test'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/cloudfunctions/db/test/invite.test.js'],
  testMatch: ['**/?(*.)+(spec|test).[tj]s?(x)'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      tsconfig: 'tsconfig.test.json',
    }],
  },
  setupFiles: ['<rootDir>/miniprogram/jest.setup.js'],
  clearMocks: true,
}

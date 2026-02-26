## Project Structure & Desgin patterns

- All code should be in the `src/` directory.
- The project should be TDD.
- All the import or require should put at the top of the file as possible. Avoid insert in the middle of the code.
- All the code should be linted and pass the linting rules before commit.

### Backend
- All modules should reside in `src/libs/` folder and under a folder name of the vendor if applicable (e.g. `src/libs/aws/s3.js` for AWS S3 related code). Or if the module is just a single function, put it in `src/libs/index.js`. If more than one function, create a separate folder for it (e.g. `src/libs/imageTools/index.js`).
- Create `src/libs/index.js` and export all modules from there for easy imports (e.g. `export { default as s3 } from './aws/s3';` and `export { default as imageTools } from './imageTools';`)

### Frontend/UI
- All UI code should be in the `src/ui/` folder, organized by screen or component (e.g. `src/ui/home/HomeScreen.js`)
- All UI components should reside in `components/` subfolder (e.g. `src/ui/home/components/PhotoGrid.js`)

### Testing
- Tests should be co-located with the code they test, in `src/__tests__/`
- Use `jest` for tests and follow the AAA pattern (Arrange, Act, Assert)
- Use `jest.mock()` to mock external dependencies and isolate unit tests
- There should be `src/__tests__/unit/` for unit tests and `src/__tests__/integration/` for integration tests if needed

/** Lets TypeScript import .txt files; the build (angular.json "loader") turns them into plain strings. */
declare module '*.txt' {
  const content: string;
  export default content;
}

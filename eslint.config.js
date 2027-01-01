import ts from 'typescript-eslint'
export default [{ignores:['**/dist/**','**/lib/**','.tools/**','node_modules/**']},...ts.configs.recommended,{rules:{'@typescript-eslint/no-explicit-any':'off'}}]

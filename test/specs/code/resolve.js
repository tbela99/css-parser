import {dirname as cssDirname} from "../../../dist/fs/resolve.js";

export function run(describe, expect, it, transform, parse, render, dirname, readFile, resolve) {

    describe('resolve a path against a url directory', function () {

        it('keeps the scheme and the authority #1', function () {
            expect(resolve('fonts/a.woff2', 'https://cdn.example.com/css/')).deep.equals({
                absolute: 'https://cdn.example.com/css/fonts/a.woff2',
                relative: 'fonts/a.woff2'
            });
        });

        it('directory without a trailing slash #2', function () {
            expect(resolve('fonts/a.woff2', 'https://cdn.example.com/css')).deep.equals({
                absolute: 'https://cdn.example.com/css/fonts/a.woff2',
                relative: 'fonts/a.woff2'
            });
        });

        it('parent directory, never above the origin #3', function () {
            expect(resolve('../a.woff2', 'https://cdn.example.com/css/')).deep.equals({
                absolute: 'https://cdn.example.com/a.woff2',
                relative: '../a.woff2'
            });
            expect(resolve('../../../a.woff2', 'https://cdn.example.com/css/').absolute).equals('https://cdn.example.com/a.woff2');
        });

        it('root relative path #4', function () {
            expect(resolve('/a.woff2', 'https://cdn.example.com/css/')).deep.equals({
                absolute: 'https://cdn.example.com/a.woff2',
                relative: '../a.woff2'
            });
        });

        it('protocol relative url, the query and the fragment are kept #5', function () {
            expect(resolve('a.woff2?v=1#x', '//cdn.example.com/css/')).deep.equals({
                absolute: '//cdn.example.com/css/a.woff2?v=1#x',
                relative: 'a.woff2?v=1#x'
            });
        });

        it('origin without a path #6', function () {
            expect(resolve('a.woff2', 'https://cdn.example.com')).deep.equals({
                absolute: 'https://cdn.example.com/a.woff2',
                relative: 'a.woff2'
            });
        });

        it('url cwd #7', function () {
            expect(resolve('b.css', 'x/y', 'https://cdn.example.com/c').absolute).equals('https://cdn.example.com/c/b.css');
        });

        it('urls and local paths are unchanged #8', function () {
            expect(resolve('https://a.b/c.css', '/x').absolute).equals('https://a.b/c.css');
            expect(resolve('a.css', '/x/y')).deep.equals({absolute: '/x/y/a.css', relative: 'a.css'});
        });

        it('the leading parent segments of a relative path are kept #9', function () {
            expect(resolve('../../q.css', 'a/b/c')).deep.equals({absolute: 'a/q.css', relative: '../../q.css'});
            expect(resolve('c.css', '../../x/sub').absolute).equals('../../x/sub/c.css');
        });

        it('the directory of a file at the root is the root #10', function () {
            expect(dirname('/a.css')).equals('/');
            expect(dirname('/')).equals('/');
            expect(dirname('/x/a.css')).equals('/x');
            expect(resolve('b.css', dirname('/a.css')).absolute).equals('/b.css');
        });

        it('windows paths: the drive letter is removed, the backslashes are slashes #11', function () {
            expect(resolve('C:\\css\\a.css', '')).deep.equals({absolute: '/css/a.css', relative: '/css/a.css'});
            expect(resolve('/C:/css/a.css', '').absolute).equals('/css/a.css');
            expect(resolve('a.css', 'C:\\css')).deep.equals({absolute: '/css/a.css', relative: 'a.css'});
            expect(resolve('img\\a.png', 'C:\\css')).deep.equals({absolute: '/css/img/a.png', relative: 'img/a.png'});
            expect(resolve('..\\b.css', 'x', 'd:\\css\\sub').absolute).equals('/css/b.css');
            expect(resolve('C:\\css\\a.css', 'C:\\css').relative).equals('a.css');
        });

        it('windows paths: the options cwd and src #12', async function () {
            const result = await parse('.a{color:red}', {src: 'C:\\css\\a.css', cwd: 'C:\\css'});

            expect(result.arena.toObject(result.ast, true).chi.length).equals(1);
        });

        it('windows paths: the file is not found #13', async function () {
            for (const file of ['C:\\missing\\a.css', 'C:/missing/a.css']) {
                const error = await parse({file}).then(() => null, (error) => error);

                expect(error instanceof Error).equals(true);
            }
        });

        it('the query and the fragment of a path are removed #14', function () {
            expect(resolve('a.css?v=1', '/x').absolute).equals('/x/a.css');
            expect(resolve('a.css#b', '/x').absolute).equals('/x/a.css');
        });

        it('the current directory #15', function () {
            expect(resolve('.', '').absolute).equals('.');
            expect(resolve('..', '/x').absolute).equals('/');
            expect(resolve('/a.css', '/')).deep.equals({absolute: '/a.css', relative: 'a.css'});
        });

        it('the directory of a url #16', function () {
            expect(cssDirname('https://cdn.example.com')).equals('https://cdn.example.com');
            expect(cssDirname('https://cdn.example.com/css/a.css')).equals('https://cdn.example.com/css');
            expect(cssDirname('')).equals('');
        });
    });
}

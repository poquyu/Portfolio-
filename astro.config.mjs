import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

function rehypeWrapTables() {
  function walk(node) {
    if (!node || !Array.isArray(node.children)) return;
    node.children = node.children.map((child) => {
      if (child.type === 'element' && child.tagName === 'table') {
        return {
          type: 'element',
          tagName: 'div',
          properties: { className: ['table-scroll'] },
          children: [child],
        };
      }
      walk(child);
      return child;
    });
  }

  return (tree) => {
    walk(tree);
  };
}

export default defineConfig({
  output: 'static',
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex, rehypeWrapTables],
    shikiConfig: {
      theme: 'github-light-default',
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});

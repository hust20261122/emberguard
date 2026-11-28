# Cloud Run 部署用：nginx 托管静态文件
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html manifest.webmanifest sw.js /usr/share/nginx/html/
COPY css /usr/share/nginx/html/css
COPY js /usr/share/nginx/html/js
COPY icons /usr/share/nginx/html/icons
RUN rm -rf /usr/share/nginx/html/js/dev
EXPOSE 8080

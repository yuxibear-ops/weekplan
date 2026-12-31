/* 本地图片库:照片不进入文字备份,避免 localStorage 容量不足导致重开后丢失 */
(function (window) {
  'use strict';

  var DB_NAME = 'weekplan_media_v1';
  var STORE_NAME = 'media';
  var dbPromise = null;

  function openDb() {
    if (!('indexedDB' in window)) {
      return Promise.reject(new Error('当前浏览器不支持本地图片库'));
    }
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      var req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () {
        dbPromise = null;
        reject(req.error || new Error('无法打开本地图片库'));
      };
      req.onblocked = function () {
        dbPromise = null;
        reject(new Error('本地图片库正被占用'));
      };
    });
    return dbPromise;
  }

  function run(mode, action) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, mode);
        var result;
        tx.oncomplete = function () { resolve(result); };
        tx.onerror = function () { reject(tx.error || new Error('图片保存失败')); };
        tx.onabort = function () { reject(tx.error || new Error('图片保存已取消')); };
        var store = tx.objectStore(STORE_NAME);
        result = action(store);
      });
    });
  }

  var MediaStore = {
    put: function (id, dataUrl) {
      return run('readwrite', function (store) {
        store.put({ id: id, dataUrl: dataUrl, updatedAt: Date.now() });
      });
    },

    remove: function (id) {
      return run('readwrite', function (store) {
        store.delete(id);
      });
    },

    clear: function () {
      return run('readwrite', function (store) {
        store.clear();
      });
    },

    getAll: function () {
      var items = {};
      return run('readonly', function (store) {
        var req = store.openCursor();
        req.onsuccess = function () {
          var cursor = req.result;
          if (!cursor) return;
          if (cursor.value && cursor.value.id && cursor.value.dataUrl) {
            items[cursor.value.id] = cursor.value.dataUrl;
          }
          cursor.continue();
        };
      }).then(function () { return items; });
    }
  };

  window.MediaStore = MediaStore;
})(window);

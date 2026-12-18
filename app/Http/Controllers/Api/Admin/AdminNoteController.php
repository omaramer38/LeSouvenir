<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\NoteResource;
use App\Models\Note;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * AdminNoteController — إدارة الملاحظات اللاصقة للأدمن مع حفظ دائم في قاعدة البيانات.
 */
class AdminNoteController extends Controller
{
    public function index(): JsonResponse
    {
        $notes = Note::orderByDesc('is_pinned')
            ->orderByDesc('created_at')
            ->get();

        return NoteResource::collection($notes)->response();
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:4000'],
            'color' => ['nullable', 'string', 'in:yellow,pink,green,blue,purple'],
        ]);

        $note = new Note();
        $note->fill([
            'title' => trim($data['title']),
            'description' => isset($data['description']) ? trim($data['description']) : '',
            'color' => $data['color'] ?? 'yellow',
            'is_pinned' => false,
            'is_archived' => false,
        ]);
        $note->created_by = $request->user()?->id;
        $note->save();

        return (new NoteResource($note))->response()->setStatusCode(201);
    }

    public function update(Request $request, int $noteId): JsonResponse
    {
        $note = Note::findOrFail($noteId);

        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:150'],
            'description' => ['sometimes', 'nullable', 'string', 'max:4000'],
            'color' => ['sometimes', 'string', 'in:yellow,pink,green,blue,purple'],
            'is_pinned' => ['sometimes', 'boolean'],
            'is_archived' => ['sometimes', 'boolean'],
        ]);

        if (array_key_exists('title', $data)) {
            $note->title = trim($data['title']);
        }
        if (array_key_exists('description', $data)) {
            $note->description = $data['description'] !== null ? trim($data['description']) : '';
        }
        if (array_key_exists('color', $data)) {
            $note->color = $data['color'];
        }
        if (array_key_exists('is_pinned', $data)) {
            $note->is_pinned = (bool) $data['is_pinned'];
        }
        if (array_key_exists('is_archived', $data)) {
            $note->is_archived = (bool) $data['is_archived'];
        }

        $note->save();

        return (new NoteResource($note))->response();
    }

    public function destroy(int $noteId): JsonResponse
    {
        $note = Note::findOrFail($noteId);
        $note->delete();

        return response()->json(['message' => 'Note deleted.']);
    }

    public function togglePin(int $noteId): JsonResponse
    {
        $note = Note::findOrFail($noteId);
        $note->is_pinned = ! $note->is_pinned;
        $note->save();

        return (new NoteResource($note))->response();
    }

    public function toggleArchive(int $noteId): JsonResponse
    {
        $note = Note::findOrFail($noteId);
        $note->is_archived = ! $note->is_archived;
        $note->save();

        return (new NoteResource($note))->response();
    }
}

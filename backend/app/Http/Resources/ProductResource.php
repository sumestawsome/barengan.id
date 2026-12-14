<?php

namespace App\Http\Resources;

use BackedEnum;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class ProductResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $thumbnailUrl = null;
        if (! empty($this->thumbnail_path)) {
            $thumbnailUrl = str_starts_with($this->thumbnail_path, 'http://') || str_starts_with($this->thumbnail_path, 'https://')
                ? $this->thumbnail_path
                : Storage::disk('public')->url($this->thumbnail_path);
        }

        return [
            'id' => $this->id,
            'category_id' => $this->category_id,
            'category' => new CategoryResource($this->whenLoaded('category')),
            'name' => $this->name,
            'slug' => $this->slug,
            'thumbnail_path' => $this->thumbnail_path,
            'thumbnail_url' => $thumbnailUrl,
            'short_description' => $this->short_description,
            'description' => $this->description,
            'usage_guide' => $this->usage_guide,
            'publish_status' => $this->publish_status instanceof BackedEnum
                ? $this->publish_status->value
                : $this->publish_status,
            'meta_title' => $this->meta_title,
            'meta_description' => $this->meta_description,
            'plans' => PlanResource::collection($this->whenLoaded('plans')),
            'faqs' => FaqResource::collection($this->whenLoaded('faqs')),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}